#!/usr/bin/env bash
#
# peacock-sync.sh - one-off export of a HITMAN World of Assassination profile.
#
# What it is for: it temporarily installs the ZHMModSDK into the game's Retail
# folder and runs a local Peacock server, so that Peacock's "transfer" page can
# pull the official profile into a JSON file. It then copies that JSON out and
# removes everything it installed.
#
# It must NOT be left installed. Finish every run with a wipe (-extract-cleanly
# does this itself, also on Ctrl+C; otherwise run -wipe), then do the two manual
# steps the wipe prints.
#
# Running the game against a private server and loading mods into it is against
# the game's licence terms. Using this script is the owner's own decision and
# the owner's own risk.
#
# Usage: peacock-sync.sh -install | -extract-cleanly | -wipe | -h

set -euo pipefail

readonly APPID=1659040
readonly GAME_DIR_NAME='HITMAN 3'
readonly TAG='[peacock-sync]'
readonly MARKER='.peacock-sync-workdir'
# Top level of ZHMModSDK-Release.zip as of the release this was written against.
readonly KNOWN_SDK_NAMES=(licenses mods crashpad_handler.exe dinput8.dll
  discord_game_sdk.dll LICENSE ResourceLib_HM3.dll ZHMModSDK.dll)
readonly RUNTIME_NAME='mods.ini' # written into Retail by the SDK at runtime

WORKDIR=${PEACOCK_SYNC_WORKDIR:-${HOME:?HOME is not set}/.cache/peacock-sync}
PORT=${PEACOCK_SYNC_PORT:-3000}
POLL=${PEACOCK_SYNC_POLL_INTERVAL:-5}
SERVER_TIMEOUT=${PEACOCK_SYNC_SERVER_TIMEOUT:-600}
NIX_NODE_PKG=${PEACOCK_SYNC_NIX_NODE_PKG:-nodejs_24}
GAME_PATTERN=${PEACOCK_SYNC_GAME_PATTERN:-HITMAN3\\.exe}
PEACOCK_API_URL=${PEACOCK_SYNC_PEACOCK_API_URL:-https://api.github.com/repos/thepeacockproject/Peacock/releases/latest}
SDK_API_URL=${PEACOCK_SYNC_SDK_API_URL:-https://api.github.com/repos/OrfeasZ/ZHMModSDK/releases/latest}

STATE_DIR=$WORKDIR/state
MANIFEST=$STATE_DIR/manifest.tsv
SNAPSHOT=$STATE_DIR/retail-before.tsv
RETAIL_FILE=$STATE_DIR/retail-path
PEACOCK_DIR_FILE=$STATE_DIR/peacock-dir
PID_FILE=$STATE_DIR/server.pid
SERVER_LOG=$WORKDIR/peacock-server.log

RETAIL=''
PEACOCK_DIR=''
ARMED=0       # 1 once -extract-cleanly may have changed something
EXPORTED=''   # path of the exported profile, once written

log()  { printf '%s %s\n' "$TAG" "$*"; }
warn() { printf '%s WARNING: %s\n' "$TAG" "$*" >&2; }
die()  { printf '%s ERROR: %s\n' "$TAG" "$*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }
need() { local t; for t in "$@"; do have "$t" || die "required tool not found on PATH: $t"; done; }

usage() {
  cat <<EOF
Usage: ${0##*/} MODE        (exactly one mode; -x and --x are the same)

  -install          Download the latest Peacock (Linux) and ZHMModSDK releases,
                    unpack them into the work directory and copy the SDK into
                    the game's Retail folder. Starts nothing.
  -extract-cleanly  Whole flow: install if needed, start Peacock on port $PORT,
                    launch the game, wait for you to connect and sync, copy the
                    profile JSON out, wait for the game to close, wipe.
                    Ctrl+C at any point stops the server and wipes.
  -wipe             Stop the server, remove what was installed into Retail,
                    remove the work directory, verify. Safe to run twice.
  -h                This help.

Environment overrides:
  PEACOCK_SYNC_WORKDIR         work directory        (default ~/.cache/peacock-sync)
  PEACOCK_SYNC_RETAIL          path of ".../$GAME_DIR_NAME/Retail" (skips Steam lookup)
  PEACOCK_SYNC_PORT            server port           (default 3000)
  PEACOCK_SYNC_OUTPUT          exported profile path (default ~/hitman-profile-<date>-<time>.json)
  PEACOCK_SYNC_PEACOCK_ZIP_URL direct URL of the Peacock zip   (skips the GitHub API)
  PEACOCK_SYNC_SDK_ZIP_URL     direct URL of the ZHMModSDK zip (skips the GitHub API)
  PEACOCK_SYNC_PEACOCK_API_URL / PEACOCK_SYNC_SDK_API_URL   release-JSON URLs
  PEACOCK_SYNC_NIX_NODE_PKG    nix package providing node (default nodejs_24)
  PEACOCK_SYNC_POLL_INTERVAL   seconds between polls (default 5)
  PEACOCK_SYNC_SERVER_TIMEOUT  seconds to wait for the server port (default 600)
  PEACOCK_SYNC_KEEP_GAME=1     after the export, do not close the game; wait for you to close it

Mods and private servers are against the game's licence terms: your decision, your risk.
EOF
}

# ---------------------------------------------------------------- guards ----

# guard_inside PATH PARENT: PATH must be non-empty, absolute, free of . and ..
# components, and strictly inside PARENT.
guard_inside() {
  local p=${1-} parent=${2-}
  [[ -n $p && -n $parent ]] || die "refusing removal: empty path (path='$p' parent='$parent')"
  [[ $p == /* && $parent == /* ]] || die "refusing removal: path not absolute: '$p' (parent '$parent')"
  [[ $parent != / ]] || die "refusing removal: parent is /"
  case "$p/" in
    */../* | */./* | *//*) die "refusing removal: suspicious path '$p'" ;;
  esac
  [[ $p == "$parent"/* && $p != "$parent/" ]] || die "refusing removal: '$p' is not inside '$parent'"
}

rm_file_in() { # PATH PARENT
  guard_inside "$1" "$2"
  if [[ -e $1 || -L $1 ]]; then
    log "remove file $1"
    rm -f -- "$1"
  fi
}

rm_tree_in() { # PATH PARENT
  guard_inside "$1" "$2"
  if [[ -e $1 || -L $1 ]]; then
    log "remove tree $1"
    rm -rf -- "$1"
  fi
}

check_rel() { # manifest entry: relative, no . or .. components
  local r=${1-}
  [[ -n $r && $r != /* ]] || return 1
  case "/$r/" in */../* | */./* | *//*) return 1 ;; esac
  return 0
}

validate_settings() {
  [[ $WORKDIR == /* ]] || die "work directory must be an absolute path: '$WORKDIR'"
  WORKDIR=${WORKDIR%/}
  [[ -n $WORKDIR && $WORKDIR != "${HOME%/}" ]] || die "work directory must not be / or \$HOME"
  case "$WORKDIR/" in */../* | */./* | *//*) die "work directory path must be clean: '$WORKDIR'" ;; esac
  [[ $PORT =~ ^[0-9]+$ ]] && ((PORT >= 1 && PORT <= 65535)) || die "bad port: '$PORT'"
  [[ $POLL =~ ^[0-9]+$ ]] && ((POLL >= 1)) || die "bad poll interval: '$POLL'"
  [[ $SERVER_TIMEOUT =~ ^[0-9]+$ ]] || die "bad server timeout: '$SERVER_TIMEOUT'"
  STATE_DIR=$WORKDIR/state
  MANIFEST=$STATE_DIR/manifest.tsv
  SNAPSHOT=$STATE_DIR/retail-before.tsv
  RETAIL_FILE=$STATE_DIR/retail-path
  PEACOCK_DIR_FILE=$STATE_DIR/peacock-dir
  PID_FILE=$STATE_DIR/server.pid
  SERVER_LOG=$WORKDIR/peacock-server.log
}

ensure_workdir() {
  if [[ -d $WORKDIR ]]; then
    if [[ ! -e $WORKDIR/$MARKER ]]; then
      [[ -z $(find "$WORKDIR" -mindepth 1 -maxdepth 1 -print -quit) ]] ||
        die "work directory '$WORKDIR' exists, is not empty and was not created by this script"
    fi
  elif [[ -e $WORKDIR ]]; then
    die "work directory path exists and is not a directory: '$WORKDIR'"
  else
    log "create work directory $WORKDIR"
    mkdir -p -- "$WORKDIR"
  fi
  chmod 700 -- "$WORKDIR"
  : >"$WORKDIR/$MARKER"
  mkdir -p -- "$STATE_DIR"
}

# ------------------------------------------------------- locating Retail ----

steam_library_paths() { # prints library paths that list the app, then all others
  local root vdf
  for root in "$HOME/.steam/steam" "$HOME/.steam/root" "$HOME/.local/share/Steam" \
    "$HOME/.var/app/com.valvesoftware.Steam/.local/share/Steam" \
    "$HOME/.var/app/com.valvesoftware.Steam/data/Steam"; do
    for vdf in "$root/steamapps/libraryfolders.vdf" "$root/config/libraryfolders.vdf"; do
      [[ -f $vdf ]] || continue
      awk -v app="$APPID" '
        /^[[:space:]]*"path"[[:space:]]+"/ {
          line = $0; sub(/^[[:space:]]*"path"[[:space:]]+"/, "", line); sub(/"[[:space:]]*$/, "", line)
          path = line; all[++n] = line; next
        }
        $0 ~ "^[[:space:]]*\"" app "\"[[:space:]]+\"" { if (path != "") print path }
        END { for (i = 1; i <= n; i++) print all[i] }
      ' "$vdf"
    done
    [[ -d $root/steamapps ]] && printf '%s\n' "$root"
  done
  return 0
}

locate_retail() { # sets RETAIL or returns 1
  local lib cand
  if [[ -n ${PEACOCK_SYNC_RETAIL:-} ]]; then
    cand=${PEACOCK_SYNC_RETAIL%/}
    [[ $cand == /* ]] || die "PEACOCK_SYNC_RETAIL must be an absolute path"
    [[ -d $cand ]] || return 1
    RETAIL=$cand
    return 0
  fi
  while IFS= read -r lib; do
    [[ $lib == /* ]] || continue
    cand=${lib%/}/steamapps/common/$GAME_DIR_NAME/Retail
    [[ -z $RETAIL && -d $cand ]] && RETAIL=$cand
  done < <(steam_library_paths)
  [[ -n $RETAIL ]]
}

check_retail_path() {
  [[ -n $RETAIL && $RETAIL == /* && $RETAIL != / ]] || die "bad Retail path: '$RETAIL'"
  case "$RETAIL/" in */../* | */./* | *//*) die "Retail path must be clean: '$RETAIL'" ;; esac
}

# resolve_retail_for_wipe: recorded path first, then override / Steam lookup.
resolve_retail_for_wipe() {
  local recorded=''
  if [[ -f $RETAIL_FILE ]]; then
    IFS= read -r recorded <"$RETAIL_FILE" || true
  fi
  if [[ -n $recorded && $recorded == /* && -d $recorded ]]; then
    RETAIL=$recorded
  elif ! locate_retail; then
    return 1
  fi
  check_retail_path
}

# ------------------------------------------------------------- processes ----

signal_game() { # SIGNAL
  local pid
  for pid in $(game_pids); do
    log "  signal $1 to pid $pid"
    kill "-$1" "$pid" 2>/dev/null || true
  done
}

# Ask the game to quit, give it 30 seconds, then end what is left.
close_game() {
  local waited=0
  log "closing the game (asking it to quit); game processes found: $(game_pids | tr '\n' ' ')"
  signal_game TERM
  while game_running && ((waited < 30)); do sleep 1; ((waited += 1)); done
  if game_running; then
    log "the game did not quit within 30s: ending it"
    signal_game KILL
    sleep 2
  fi
  if game_running; then
    warn "the game is STILL running (pids: $(game_pids | tr '\n' ' ')). Close it by hand; waiting."
  fi
}

# Prints the pids of the game's own processes: those whose program name (argv[0], or the kernel's short name)
# is the game executable. A process that merely mentions the executable in its arguments (a shell, an editor,
# a search) does not count; Steam's launch wrappers end by themselves once the game is gone.
# PEACOCK_SYNC_GAME_PATTERN, if set, is matched against argv[0] instead.
game_pids() {
  local d pid arg0 comm exe all
  for d in /proc/[0-9]*; do
    pid=${d#/proc/}
    [[ $pid == "$$" || $pid == "$BASHPID" ]] && continue
    arg0=$({ tr '\0' '\n' <"$d/cmdline" | head -n 1; } 2>/dev/null || true)   # a process may vanish while we look
    comm=$(cat "$d/comm" 2>/dev/null || true)
    if [[ -n ${PEACOCK_SYNC_GAME_PATTERN:-} ]]; then
      if [[ $arg0 =~ $GAME_PATTERN ]]; then printf '%s\n' "$pid"; fi
      continue
    fi
    # 1. The program name is the game executable. Under Wine/Proton argv[0] may also hold the arguments.
    if [[ ${arg0,,} =~ (^|[\\/])hitman3\.exe($|[[:space:]]) || ${comm,,} == hitman3.exe ]]; then
      printf '%s\n' "$pid"; continue
    fi
    # 2. A Wine process (by its real binary) that was started for the game executable.
    exe=$(readlink "$d/exe" 2>/dev/null || true); exe=${exe##*/}
    if [[ $exe == wine* || $exe == proton* ]]; then
      all=$({ tr '\0' ' ' <"$d/cmdline"; } 2>/dev/null || true)
      if [[ ${all,,} =~ (^|[\\/[:space:]])hitman3\.exe ]]; then printf '%s\n' "$pid"; fi
    fi
  done
  return 0
}

game_running() { [[ -n $(game_pids) ]]; }

proc_starttime() { # field 22 of /proc/PID/stat (comm may contain spaces)
  local s
  s=$(cat "/proc/$1/stat" 2>/dev/null) || return 1
  s=${s##*) }
  # shellcheck disable=SC2086
  set -- $s
  printf '%s\n' "${20}"
}

# server_pid_if_ours: prints the pid if the pid file names a live process that
# has the recorded start time and the Peacock folder as working directory.
server_pid_if_ours() {
  local pid='' start='' cwd=''
  [[ -f $PID_FILE ]] || return 1
  { IFS= read -r pid && IFS= read -r start && IFS= read -r cwd; } <"$PID_FILE" || return 1
  [[ $pid =~ ^[0-9]+$ && -n $start && -n $cwd ]] || return 1
  [[ -d /proc/$pid ]] || return 1
  [[ $(proc_starttime "$pid" || true) == "$start" ]] || return 1
  [[ $(readlink -- "/proc/$pid/cwd" 2>/dev/null || true) == "$cwd" ]] || return 1
  printf '%s\n' "$pid"
}

port_answers() {
  curl --noproxy '*' -s -o /dev/null --max-time 3 "http://127.0.0.1:$PORT/" 2>/dev/null
}

stop_server() {
  local pid pgid i
  if [[ ! -f $PID_FILE ]]; then
    log "no server pid file: no server of this script to stop"
    return 0
  fi
  if ! pid=$(server_pid_if_ours); then
    log "pid file present, but that process is gone or is not our server: nothing killed"
    rm -f -- "$PID_FILE"
    return 0
  fi
  pgid=$(ps -o pgid= -p "$pid" 2>/dev/null | tr -d ' ' || true)
  if [[ $pgid == "$pid" ]]; then
    log "stop Peacock server (process group $pid)"
    kill -TERM -- "-$pid" 2>/dev/null || true
  else
    log "stop Peacock server (pid $pid)"
    have pkill && { pkill -TERM -P "$pid" 2>/dev/null || true; }
    kill -TERM "$pid" 2>/dev/null || true
  fi
  for ((i = 0; i < 20; i++)); do
    [[ -d /proc/$pid ]] || break
    sleep 0.5
  done
  if [[ -d /proc/$pid ]]; then
    warn "server did not stop on TERM, sending KILL"
    if [[ $pgid == "$pid" ]]; then kill -KILL -- "-$pid" 2>/dev/null || true; else kill -KILL "$pid" 2>/dev/null || true; fi
    sleep 1
  fi
  rm -f -- "$PID_FILE"
}

start_server() {
  local -a cmd
  local pid i=0
  if pid=$(server_pid_if_ours); then
    log "Peacock server of an earlier run is still running (pid $pid): reusing it"
  else
    port_answers && die "something else already answers on port $PORT; stop it or set PEACOCK_SYNC_PORT"
    if have nix-shell; then
      cmd=(nix-shell -p "$NIX_NODE_PKG" --run 'exec node --enable-source-maps --harmony chunk0.js --hmr')
    elif have node; then
      cmd=(node --enable-source-maps --harmony chunk0.js --hmr)
    else
      die "neither nix-shell nor node found on PATH: cannot start Peacock"
    fi
    if [[ -f $PEACOCK_DIR/.nvmrc ]]; then
      log "Peacock's .nvmrc asks for Node $(head -n 1 -- "$PEACOCK_DIR/.nvmrc" | tr -d '[:space:]') (nix package used: $NIX_NODE_PKG)"
    fi
    have setsid && cmd=(setsid "${cmd[@]}")
    log "start Peacock server in $PEACOCK_DIR: PORT=$PORT ${cmd[*]}"
    log "server log: $SERVER_LOG"
    # The child records itself in the pid file before it becomes the server
    # (exec keeps the pid), so an interrupt can never find a server without one.
    (
      cd -- "$PEACOCK_DIR" || exit 1
      printf '%s\n%s\n%s\n' "$BASHPID" "$(proc_starttime "$BASHPID")" "$PEACOCK_DIR" >"$PID_FILE"
      PORT=$PORT exec "${cmd[@]}" >>"$SERVER_LOG" 2>&1 </dev/null
    ) &
    sleep 0.5
    server_pid_if_ours >/dev/null ||
      { tail -n 20 -- "$SERVER_LOG" >&2 || true; die "server process exited at once; see log above"; }
  fi
  log "waiting for http://localhost:$PORT to answer (up to ${SERVER_TIMEOUT}s; first run may download Node)"
  until port_answers; do
    if ! server_pid_if_ours >/dev/null; then
      tail -n 20 -- "$SERVER_LOG" >&2 || true
      die "Peacock server exited before the port answered; see log above"
    fi
    ((i += 1))
    ((i <= SERVER_TIMEOUT)) || die "Peacock server did not answer within ${SERVER_TIMEOUT}s; see $SERVER_LOG"
    sleep 1
  done
  log "Peacock server answers on port $PORT"
}

launch_game() {
  local url="steam://rungameid/$APPID" launcher=''
  if have steam; then launcher=steam; elif have xdg-open; then launcher=xdg-open; fi
  if [[ -z $launcher ]]; then
    warn "neither steam nor xdg-open found: start the game from Steam yourself now"
    return 0
  fi
  log "launch the game: $launcher $url"
  if have setsid; then
    setsid "$launcher" "$url" >>"$WORKDIR/steam-launch.log" 2>&1 </dev/null &
  else
    nohup "$launcher" "$url" >>"$WORKDIR/steam-launch.log" 2>&1 </dev/null &
  fi
}

# -------------------------------------------------------------- download ----

release_asset_url() { # API_URL NAME_REGEX
  local json url
  log "query $1" >&2
  json=$(curl -fsSL --retry 2 --max-time 60 -H 'Accept: application/vnd.github+json' -- "$1") ||
    die "could not read release information from $1"
  url=$(printf '%s\n' "$json" | grep -oE '"browser_download_url"[[:space:]]*:[[:space:]]*"[^"]+"' |
    sed -E 's/^.*"([^"]+)"$/\1/' | grep -E -- "/$2\$" | head -n 1 || true)
  [[ -n $url ]] || die "no asset matching /$2/ in $1"
  printf '%s\n' "$url"
}

download() { # URL DEST
  log "download $1"
  log "      to $2"
  curl -fL --retry 2 -sS -o "$2" -- "$1" || die "download failed: $1"
  [[ -s $2 ]] || die "downloaded file is empty: $2"
}

fetch_and_unpack() {
  need curl unzip
  local dl=$WORKDIR/downloads purl surl chunk
  rm_tree_in "$WORKDIR/downloads" "$WORKDIR"
  rm_tree_in "$WORKDIR/peacock" "$WORKDIR"
  rm_tree_in "$WORKDIR/sdk" "$WORKDIR"
  mkdir -p -- "$dl" "$WORKDIR/peacock" "$WORKDIR/sdk"

  purl=${PEACOCK_SYNC_PEACOCK_ZIP_URL:-}
  [[ -n $purl ]] || purl=$(release_asset_url "$PEACOCK_API_URL" 'Peacock-v[0-9][0-9A-Za-z.+-]*-linux\.zip')
  surl=${PEACOCK_SYNC_SDK_ZIP_URL:-}
  [[ -n $surl ]] || surl=$(release_asset_url "$SDK_API_URL" 'ZHMModSDK-Release\.zip')
  download "$purl" "$dl/peacock.zip"
  download "$surl" "$dl/sdk.zip"

  log "unpack Peacock into $WORKDIR/peacock"
  unzip -q -o "$dl/peacock.zip" -d "$WORKDIR/peacock" || die "could not unpack the Peacock zip"
  log "unpack ZHMModSDK into $WORKDIR/sdk"
  unzip -q -o "$dl/sdk.zip" -d "$WORKDIR/sdk" || die "could not unpack the ZHMModSDK zip"

  chunk=$(find "$WORKDIR/peacock" -maxdepth 2 -type f -name chunk0.js -print -quit)
  [[ -n $chunk ]] || die "chunk0.js not found in the Peacock zip: layout changed?"
  PEACOCK_DIR=${chunk%/chunk0.js}
  printf '%s\n' "$PEACOCK_DIR" >"$PEACOCK_DIR_FILE"

  [[ -f $WORKDIR/sdk/dinput8.dll && -f $WORKDIR/sdk/ZHMModSDK.dll ]] ||
    die "dinput8.dll / ZHMModSDK.dll not at the top of the SDK zip: layout changed?"
  [[ -z $(find "$WORKDIR/sdk" -mindepth 1 ! -type f ! -type d -print -quit) ]] ||
    die "the SDK zip contains links or special files: refusing to install it"
}

# --------------------------------------------------------------- install ----

snapshot_retail() { # prints: type <TAB> size <TAB> mtime <TAB> relative path
  {
    find "$RETAIL" -mindepth 1 -type d -printf 'd\t-\t-\t%P\n'
    find "$RETAIL" -mindepth 1 ! -type d -printf '%y\t%s\t%T@\t%P\n'
  } | LC_ALL=C sort -t $'\t' -k4
}

manifest_has_top() { # NAME: is NAME a top-level entry of the recorded manifest?
  [[ -f $MANIFEST ]] || return 1
  awk -F'\t' -v n="$1" '$2 == n { found = 1 } END { exit !found }' "$MANIFEST"
}

# conflicts NAME...: names present in Retail that no earlier run recorded.
conflicts() {
  local n bad=()
  for n in "$@"; do
    if [[ -e $RETAIL/$n || -L $RETAIL/$n ]]; then
      if [[ $n == "$RUNTIME_NAME" ]]; then
        [[ -f $MANIFEST ]] || bad+=("$n")
      else
        manifest_has_top "$n" || bad+=("$n")
      fi
    fi
  done
  ((${#bad[@]} == 0)) && return 0
  printf '%s ERROR: already present in %s and not installed by this script:\n' "$TAG" "$RETAIL" >&2
  printf '    %s\n' "${bad[@]}" >&2
  die "refusing to install over foreign files; nothing in Retail was changed"
}

is_installed() {
  local kind rel
  [[ -s $MANIFEST && -f $RETAIL_FILE && -f $PEACOCK_DIR_FILE ]] || return 1
  [[ $(head -n 1 -- "$RETAIL_FILE") == "$RETAIL" ]] || return 1
  IFS= read -r PEACOCK_DIR <"$PEACOCK_DIR_FILE" || return 1
  [[ $PEACOCK_DIR == "$WORKDIR"/* && -f $PEACOCK_DIR/chunk0.js ]] || return 1
  while IFS=$'\t' read -r kind rel; do
    check_rel "$rel" || return 1
    if [[ $kind == d ]]; then [[ -d $RETAIL/$rel ]] || return 1; else [[ -f $RETAIL/$rel ]] || return 1; fi
  done <"$MANIFEST"
  return 0
}

locate_retail_for_install() {
  locate_retail || die "could not find '$GAME_DIR_NAME/Retail' in any Steam library (app $APPID); set PEACOCK_SYNC_RETAIL"
  check_retail_path
  [[ -f $RETAIL/HITMAN3.exe ]] || die "'$RETAIL' has no HITMAN3.exe: not the game's Retail folder?"
  [[ -w $RETAIL ]] || die "'$RETAIL' is not writable"
  log "Retail folder: $RETAIL"
}

do_install() {
  local kind rel new_manifest
  local -a tops=()
  need find awk sed sort
  game_running && die "the game is running: close it first"
  [[ -n $RETAIL ]] || locate_retail_for_install
  if [[ -f $RETAIL_FILE && -s $MANIFEST && $(head -n 1 -- "$RETAIL_FILE") != "$RETAIL" ]]; then
    die "an earlier run installed into '$(head -n 1 -- "$RETAIL_FILE")'; run -wipe first"
  fi
  if is_installed; then
    log "already installed (manifest: $MANIFEST): nothing to do"
    return 0
  fi
  conflicts "${KNOWN_SDK_NAMES[@]}" "$RUNTIME_NAME"
  ensure_workdir
  fetch_and_unpack

  while IFS= read -r rel; do tops+=("$rel"); done < <(find "$WORKDIR/sdk" -mindepth 1 -maxdepth 1 -printf '%P\n' | LC_ALL=C sort)
  conflicts "${tops[@]}" "${KNOWN_SDK_NAMES[@]}" "$RUNTIME_NAME"
  for rel in "${tops[@]}"; do
    [[ " ${KNOWN_SDK_NAMES[*]} " == *" $rel "* ]] ||
      warn "the SDK release has a top-level name this script does not know: '$rel' (recorded in the manifest all the same)"
  done

  printf '%s\n' "$RETAIL" >"$RETAIL_FILE"
  if [[ ! -f $SNAPSHOT ]]; then
    log "record the state of Retail before install: $SNAPSHOT"
    snapshot_retail >"$SNAPSHOT.tmp"
    mv -- "$SNAPSHOT.tmp" "$SNAPSHOT"
  fi

  # The manifest is complete on disk before the first byte reaches Retail.
  new_manifest=$(
    {
      [[ -f $MANIFEST ]] && cat -- "$MANIFEST"
      find "$WORKDIR/sdk" -mindepth 1 -type d -printf 'd\t%P\n'
      find "$WORKDIR/sdk" -mindepth 1 -type f -printf 'f\t%P\n'
    } | LC_ALL=C sort -u
  )
  printf '%s\n' "$new_manifest" >"$MANIFEST.tmp"
  mv -- "$MANIFEST.tmp" "$MANIFEST"
  log "manifest written: $MANIFEST ($(wc -l <"$MANIFEST") entries)"

  while IFS=$'\t' read -r kind rel; do
    check_rel "$rel" || die "bad manifest entry: '$rel'"
    [[ -e $WORKDIR/sdk/$rel ]] || continue # entry of an older manifest
    if [[ $kind == d ]]; then
      log "mkdir $RETAIL/$rel"
      mkdir -p -- "$RETAIL/$rel"
    else
      log "copy  $RETAIL/$rel"
      cp -f -- "$WORKDIR/sdk/$rel" "$RETAIL/$rel"
    fi
  done <"$MANIFEST"
  log "installed. Peacock is unpacked in $PEACOCK_DIR"
}

# ------------------------------------------------------------------ wipe ----

# do_wipe FALLBACK(0|1): with 0, Retail is only touched when a manifest exists.
do_wipe() {
  local fallback=$1 kind rel top snap='' have_manifest=0 leftovers=0 line
  local -a names=() files=() extra=()
  need find awk

  stop_server

  if resolve_retail_for_wipe; then
    log "Retail folder: $RETAIL"
    game_running && warn "the game is still running: close it and run -wipe once more, it may write $RUNTIME_NAME again"
    if [[ -s $MANIFEST ]]; then
      have_manifest=1
      while IFS=$'\t' read -r kind rel; do
        check_rel "$rel" || { warn "skipping bad manifest entry '$rel'"; continue; }
        top=${rel%%/*}
        [[ " ${names[*]-} " == *" $top "* ]] || names+=("$top")
        [[ $kind == f ]] && files+=("$rel")
      done <"$MANIFEST"
      log "removing the ${#files[@]} files and the directories recorded in the manifest"
      for rel in "${files[@]}"; do rm_file_in "$RETAIL/$rel" "$RETAIL"; done
      for top in "${names[@]}"; do
        # What is left under a recorded top-level name is a directory this
        # script created; anything in it was put there by the SDK at runtime.
        if [[ -d $RETAIL/$top && ! -L $RETAIL/$top ]]; then
          while IFS= read -r line; do log "  also removing (created after install): $top/$line"; done \
            < <(find "$RETAIL/$top" -mindepth 1 ! -type d -printf '%P\n')
        fi
        rm_tree_in "$RETAIL/$top" "$RETAIL"
      done
      rm_file_in "$RETAIL/$RUNTIME_NAME" "$RETAIL"
    elif [[ $fallback == 1 ]]; then
      warn "no manifest found: FALLING BACK to the eight known SDK names plus $RUNTIME_NAME"
      warn "(${KNOWN_SDK_NAMES[*]})"
      for top in "${KNOWN_SDK_NAMES[@]}"; do rm_tree_in "$RETAIL/$top" "$RETAIL"; done
      rm_file_in "$RETAIL/$RUNTIME_NAME" "$RETAIL"
    else
      log "no manifest: this run put nothing into Retail, leaving it untouched"
    fi
    [[ -f $SNAPSHOT ]] && snap=$(cat -- "$SNAPSHOT")
  else
    warn "could not find the Retail folder: nothing removed or checked there (set PEACOCK_SYNC_RETAIL and run -wipe again)"
  fi

  if [[ -d $WORKDIR ]]; then
    if [[ -e $WORKDIR/$MARKER ]]; then
      rm_tree_in "$WORKDIR" "$(dirname -- "$WORKDIR")"
    elif [[ -z $(find "$WORKDIR" -mindepth 1 -maxdepth 1 -print -quit) ]]; then
      log "remove empty work directory $WORKDIR"
      rmdir -- "$WORKDIR"
    else
      warn "work directory '$WORKDIR' was not created by this script: left alone"
    fi
  else
    log "work directory $WORKDIR does not exist: nothing to remove"
  fi

  if [[ -n $RETAIL ]]; then
    log "verifying $RETAIL"
    for top in "${KNOWN_SDK_NAMES[@]}" "$RUNTIME_NAME" "${names[@]}"; do
      [[ " ${extra[*]-} " == *" $top "* ]] && continue
      extra+=("$top")
      if [[ -e $RETAIL/$top || -L $RETAIL/$top ]]; then
        leftovers=1
        if [[ $have_manifest == 1 || $fallback == 1 ]]; then
          warn "STILL PRESENT: $RETAIL/$top"
        else
          warn "present, not installed by this run, left alone: $RETAIL/$top"
        fi
      fi
    done
    if [[ -n $snap ]]; then
      line=$(awk -F'\t' '
        $4 ~ /^vkd3d-proton\.cache[^\/]*$/ { next }
        FILENAME == ARGV[1] { before[$4] = $1 FS $2 FS $3; next }
        { seen[$4] = 1
          if (!($4 in before)) print "    new since install:     " $4
          else if (before[$4] != $1 FS $2 FS $3) print "    changed since install: " $4 }
        END { for (k in before) if (!(k in seen)) print "    missing since install: " k }
      ' <(printf '%s\n' "$snap") <(snapshot_retail))
      if [[ -n $line ]]; then
        leftovers=1
        warn "Retail differs from its state before install (vkd3d-proton.cache* ignored):"
        printf '%s\n' "$line" >&2
      else
        log "Retail matches its state before install (vkd3d-proton.cache* ignored)"
      fi
    else
      log "no pre-install record available: only the known SDK names were checked"
    fi
    [[ $leftovers == 0 ]] && log "Retail is clean"
  fi

  cat <<EOF
$TAG Two steps are left for you, by hand:
$TAG   1. Steam > HITMAN World of Assassination > Properties > General > Launch Options:
$TAG      remove any WINEDLLOVERRIDES=... entry (e.g. WINEDLLOVERRIDES="dinput8=n,b" %command%).
$TAG   2. Steam > HITMAN World of Assassination > Properties > Installed Files >
$TAG      "Verify integrity of game files".
EOF
  [[ -n $RETAIL && $leftovers == 0 ]]
}

# ------------------------------------------------------- extract-cleanly ----

profile_is_synced() { # FILE: valid JSON with a non-empty Extensions.LastOfficialSync
  if have jq; then
    jq -e '(.Extensions.LastOfficialSync // "") | tostring | (length > 0 and . != "false")' -- "$1" >/dev/null 2>&1
  elif have python3; then
    python3 -I -c '
import json, sys
with open(sys.argv[1], encoding="utf-8") as fh:
    v = json.load(fh).get("Extensions", {}).get("LastOfficialSync")
sys.exit(0 if v not in (None, "", False) else 1)' "$1" >/dev/null 2>&1
  else
    grep -Eq '"LastOfficialSync"[[:space:]]*:[[:space:]]*("[^"]+"|[0-9])' -- "$1" 2>/dev/null
  fi
}

# Presses "Sync Now" for the owner: the transfer page only posts to this local address with the profile's id, and
# the id is the name of the file Peacock writes once the game has connected. Until the game has connected in this
# server session Peacock answers with an error ("connect to Peacock first"); then we simply try again next round.
SYNC_ASKED=""
try_sync() {
  local f id resp
  for f in "$PEACOCK_DIR"/userdata/users/*.json; do
    [[ -f $f ]] || continue
    id=$(basename -- "$f" .json)
    [[ $id =~ ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$ ]] || continue
    profile_is_synced "$f" && continue
    resp=$(curl -sS -m 120 -X POST -H 'Content-Type: application/json' -d '{}' \
      "http://localhost:$PORT/_wf/sync-progress?gv=h3&user=$id" 2>/dev/null || true)
    if [[ $resp == *'"success":true'* ]]; then
      log "transfer requested for profile $id: Peacock reports success"
    elif [[ $SYNC_ASKED != *"$id"* ]]; then
      SYNC_ASKED+=" $id"
      log "profile $id found; Peacock is not ready to transfer yet (${resp:-no answer}). Retrying each round."
    fi
  done
  return 0
}

find_synced_profile() { # prints the newest synced profile JSON, if any
  local dir=$PEACOCK_DIR/userdata/users f best=''
  [[ -d $dir ]] || return 1
  for f in "$dir"/*.json; do
    [[ -f $f && ${f##*/} != lop.json ]] || continue
    profile_is_synced "$f" || continue
    if [[ -z $best || $f -nt $best ]]; then best=$f; fi
  done
  [[ -n $best ]] || return 1
  printf '%s\n' "$best"
}

write_new() { # SRC DST: never overwrites; mode 600
  local src=$1 dst=$2
  [[ ! -e $dst && ! -L $dst ]] || return 1
  (umask 077; set -o noclobber; cat -- "$src" >"$dst") 2>/dev/null || return 1
  chmod 600 -- "$dst"
  if ! cmp -s -- "$src" "$dst"; then
    rm -f -- "$dst"
    return 2
  fi
}

export_profile() { # SRC; sets EXPORTED
  local src=$1 stamp out alt rc=0
  stamp=$(date +%Y%m%d-%H%M%S)
  out=${PEACOCK_SYNC_OUTPUT:-$HOME/hitman-profile-$stamp.json}
  log "copy $src"
  log "  to $out"
  write_new "$src" "$out" || rc=$?
  if [[ $rc == 1 ]]; then
    alt=$HOME/hitman-profile-$stamp-$$.json
    warn "'$out' exists or cannot be written; not overwriting, using $alt"
    out=$alt
    rc=0
    write_new "$src" "$out" || rc=$?
  fi
  [[ $rc == 0 ]] || return 1
  EXPORTED=$out
}

print_steps() {
  cat <<EOF

$TAG ======================= YOUR TURN =======================
$TAG  In the game (it is starting now):
$TAG   1. Open the SDK panel with the key left of 1 (the ~ / ^ key).
$TAG   2. Enable the "OnlineTools" mod.
$TAG   3. In OnlineTools choose "Old Patcher Settings".
$TAG   4. Set the address to   localhost:$PORT   and apply.
$TAG   5. Let the game connect to Peacock (reach the main menu). Leave it open.
$TAG  That is all. As soon as the game has connected, this script asks Peacock for
$TAG  the transfer itself, exports the profile, closes the game and wipes.
$TAG  Only if nothing happens for a few minutes, do it by hand in a browser:
$TAG   http://localhost:$PORT/ui/transfer  ->  HITMAN 3, your profile, "Sync Now".
$TAG  Ctrl+C aborts and wipes.
$TAG =========================================================

EOF
}

on_exit() {
  local rc=$?
  trap '' INT TERM
  trap - EXIT
  if [[ $ARMED == 1 ]]; then
    ARMED=0
    warn "interrupted or failed (exit code $rc): stopping the server and wiping"
    set +e
    (do_wipe 0)
    set -e
    [[ -z $EXPORTED ]] || log "the profile exported earlier is kept: $EXPORTED"
  fi
  exit "$rc"
}

do_extract() {
  local out=${PEACOCK_SYNC_OUTPUT:-} profile size1 size2 ticks=0 quiet=0
  need curl unzip find awk sed sort cmp
  if [[ -n $out ]]; then
    [[ $out == /* ]] || die "PEACOCK_SYNC_OUTPUT must be an absolute path"
    [[ ! -e $out && ! -L $out ]] || die "output file already exists, will not overwrite: $out"
    [[ -d $(dirname -- "$out") ]] || die "directory of the output file does not exist: $(dirname -- "$out")"
  fi
  have nix-shell || have node || die "neither nix-shell nor node found on PATH: cannot run Peacock"
  game_running && die "the game is already running: close it first"
  locate_retail_for_install
  if ! is_installed; then conflicts "${KNOWN_SDK_NAMES[@]}" "$RUNTIME_NAME"; fi

  # From here on, any exit that is not the regular end wipes (manifest only).
  trap on_exit EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  ARMED=1

  do_install
  start_server
  launch_game
  print_steps

  log "waiting for a synced profile in $PEACOCK_DIR/userdata/users (polling every ${POLL}s)"
  while :; do
    if profile=$(find_synced_profile); then
      size1=$(wc -c <"$profile")
      sleep 1
      size2=$(wc -c <"$profile" 2>/dev/null || echo -1)
      if [[ $size1 == "$size2" ]] && profile_is_synced "$profile" && export_profile "$profile"; then
        break
      fi
    fi
    server_pid_if_ours >/dev/null || die "the Peacock server is no longer running; see $SERVER_LOG"
    try_sync
    ((ticks += 1))
    ((ticks % 12 == 0)) && log "still waiting for the sync ($((ticks * POLL))s) ..."
    sleep "$POLL"
  done
  log "PROFILE EXPORTED: $EXPORTED ($(wc -c <"$EXPORTED") bytes)"

  # The profile is out, so the game has no further use here. Close it ourselves, so that the wipe never runs
  # under a game that still has the mod loaded. PEACOCK_SYNC_KEEP_GAME=1 leaves closing to the owner.
  if ! game_running; then
    warn "no game process found. If the game is still open, this script cannot see it: close it by hand NOW,"
    warn "before the wipe below removes the mod files it has loaded. Waiting 15 seconds."
    sleep 15
  fi
  if game_running; then
    if [[ ${PEACOCK_SYNC_KEEP_GAME:-0} == 1 ]]; then
      log "please close the game now; waiting until no game process is left"
    else
      close_game
    fi
  fi
  while ((quiet < 2)); do
    if game_running; then quiet=0; else ((quiet += 1)); fi
    ((quiet < 2)) && sleep "$POLL"
  done
  log "no game process left: wiping"

  ARMED=0
  trap '' INT TERM # a wipe that has begun runs to its end
  local rc=0
  do_wipe 0 || rc=$?
  trap - EXIT
  log "exported profile: $EXPORTED"
  return "$rc"
}

# ------------------------------------------------------------------ main ----

main() {
  local mode='' arg
  for arg in "$@"; do
    case "$arg" in
      -install | --install | -extract-cleanly | --extract-cleanly | -wipe | --wipe)
        [[ -z $mode ]] || { usage >&2; die "give exactly one mode"; }
        mode=${arg##*-}
        [[ $arg == *extract-cleanly ]] && mode=extract
        ;;
      -h | --help | -help)
        usage
        exit 0
        ;;
      *)
        usage >&2
        die "unknown argument: $arg"
        ;;
    esac
  done
  [[ -n $mode ]] || { usage >&2; die "give exactly one of -install, -extract-cleanly, -wipe"; }
  [[ $(id -u) != 0 ]] || warn "running as root; this script needs no root rights and never uses sudo"
  validate_settings

  case "$mode" in
    install) do_install ;;
    extract) do_extract ;;
    wipe) do_wipe 1 ;;
  esac
}

main "$@"
