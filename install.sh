#!/bin/sh
# Magnum Opus Router — One-Line Installer (macOS & Linux)
# Installs a local portable Node.js LTS runtime if Node >= 18 is missing,
# downloads magnum-opus-router.mjs, and launches it immediately.
set -eu

REPO_RAW="https://raw.githubusercontent.com/magnumopuscloud-eng/MagnumOpusRouter/main"
ROUTER_URL="${REPO_RAW}/magnum-opus-router.mjs"
DEFAULT_NODE_VERSION="v26.14.0"

APP_DIR="${MAGNUM_OPUS_HOME:-$HOME/.magnum-opus}"
NODE_DIR="$APP_DIR/node"
BIN_DIR="$APP_DIR/bin"
ROUTER_FILE="$APP_DIR/magnum-opus-router.mjs"

printf "\nMagnum Opus Router — One-Line Setup\n"

fetch_stdout() {
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL "$1"
  elif command -v wget >/dev/null 2>&1; then
    wget -qO- "$1"
  else
    printf "Error: neither curl nor wget was found. Please install curl and try again.\n" >&2
    exit 1
  fi
}

fetch_to_file() {
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL "$1" -o "$2"
  elif command -v wget >/dev/null 2>&1; then
    wget -qO "$2" "$1"
  else
    printf "Error: neither curl nor wget was found. Please install curl and try again.\n" >&2
    exit 1
  fi
}

get_node_major() {
  "$1" -v 2>/dev/null | sed 's/^v//' | awk -F. '{print ($1 + 0)}'
}

NODE_BIN=""

if command -v node >/dev/null 2>&1; then
  SYS_NODE="$(command -v node)"
  SYS_MAJOR="$(get_node_major "$SYS_NODE" || printf "0")"
  if [ "$SYS_MAJOR" -ge 18 ] 2>/dev/null; then
    NODE_BIN="$SYS_NODE"
  fi
fi

if [ -z "$NODE_BIN" ] && [ -x "$NODE_DIR/bin/node" ]; then
  LOCAL_MAJOR="$(get_node_major "$NODE_DIR/bin/node" || printf "0")"
  if [ "$LOCAL_MAJOR" -ge 18 ] 2>/dev/null; then
    NODE_BIN="$NODE_DIR/bin/node"
  fi
fi

if [ -z "$NODE_BIN" ]; then
  OS_RAW="$(uname -s)"
  ARCH_RAW="$(uname -m)"

  case "$OS_RAW" in
    Darwin) OS="darwin" ;;
    Linux) OS="linux" ;;
    *)
      printf "Unsupported operating system: %s\n" "$OS_RAW" >&2
      exit 1
      ;;
  esac

  case "$ARCH_RAW" in
    x86_64|amd64) ARCH="x64" ;;
    arm64|aarch64) ARCH="arm64" ;;
    *)
      printf "Unsupported CPU architecture: %s\n" "$ARCH_RAW" >&2
      exit 1
      ;;
  esac

  PLATFORM="${OS}-${ARCH}"
  if [ "$OS" = "linux" ] && [ "$ARCH" = "x64" ]; then
    if ldd --version 2>&1 | grep -qi musl; then
      PLATFORM="linux-x64-musl"
    fi
  fi

  NODE_VER="$(
    fetch_stdout "https://nodejs.org/dist/index.tab" 2>/dev/null \
      | awk -F'\t' 'NR>1 && $10 != "-" && $1 ~ /^v[0-9]+\.[0-9]+\.[0-9]+$/ {print $1; exit}' \
      || true
  )"
  if [ -z "$NODE_VER" ]; then
    NODE_VER="$DEFAULT_NODE_VERSION"
  fi

  NODE_TAR_URL="https://nodejs.org/dist/${NODE_VER}/node-${NODE_VER}-${PLATFORM}.tar.gz"
  TMP_DIR="$(mktemp -d 2>/dev/null || mktemp -d -t magnum-opus-install)"
  trap 'rm -rf "$TMP_DIR"' EXIT INT TERM

  printf "Installing portable Node.js %s (%s)...\n" "$NODE_VER" "$PLATFORM"
  fetch_to_file "$NODE_TAR_URL" "$TMP_DIR/node.tar.gz"

  mkdir -p "$TMP_DIR/extract" "$APP_DIR"
  tar -xzf "$TMP_DIR/node.tar.gz" -C "$TMP_DIR/extract"

  EXTRACTED_DIR="$TMP_DIR/extract/node-${NODE_VER}-${PLATFORM}"
  if [ ! -x "$EXTRACTED_DIR/bin/node" ]; then
    printf "Error: downloaded Node.js archive did not contain bin/node.\n" >&2
    exit 1
  fi

  rm -rf "${NODE_DIR}.old"
  if [ -d "$NODE_DIR" ]; then
    mv "$NODE_DIR" "${NODE_DIR}.old"
  fi
  mv "$EXTRACTED_DIR" "$NODE_DIR"
  rm -rf "${NODE_DIR}.old"

  NODE_BIN="$NODE_DIR/bin/node"
  printf "Portable Node.js ready at %s\n" "$NODE_BIN"
fi

mkdir -p "$APP_DIR" "$BIN_DIR"

printf "Downloading magnum-opus-router.mjs...\n"
ROUTER_TMP="${ROUTER_FILE}.tmp.$$"
fetch_to_file "$ROUTER_URL" "$ROUTER_TMP"

if ! head -n 1 "$ROUTER_TMP" | grep -q "node"; then
  rm -f "$ROUTER_TMP"
  printf "Error: downloaded file from GitHub was not a valid Node.js script.\n" >&2
  exit 1
fi

chmod +x "$ROUTER_TMP"
mv -f "$ROUTER_TMP" "$ROUTER_FILE"

cat > "$BIN_DIR/magnum-opus" <<EOF
#!/bin/sh
exec "$NODE_BIN" "$ROUTER_FILE" "\$@"
EOF
chmod +x "$BIN_DIR/magnum-opus"

printf "Saved to %s\n" "$ROUTER_FILE"
printf "Starting Magnum Opus Router...\n\n"

if [ ! -t 0 ] && ( : </dev/tty ) 2>/dev/null; then
  exec "$NODE_BIN" "$ROUTER_FILE" "$@" </dev/tty
else
  exec "$NODE_BIN" "$ROUTER_FILE" "$@"
fi
