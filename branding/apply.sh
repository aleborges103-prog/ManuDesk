#!/usr/bin/env bash
# ManuDesk branding applied on top of RustDesk sources (run from repo root after checkout with submodules)
set -e
CFG=libs/hbb_common/src/config.rs
if [ -f "$CFG" ]; then
  sed -i.bak 's/RwLock::new("RustDesk".to_owned())/RwLock::new("ManuDesk".to_owned())/' "$CFG" && rm -f "$CFG.bak"
  grep -n 'APP_NAME' "$CFG" | head -2
fi
