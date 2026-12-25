#!/bin/sh
# Installs the free tools that the hardware projects run. Safe to run again. Usage: sh tools/hardware.sh [more Ubuntu packages]
set -e
[ "$(id -u)" = 0 ] && S= || S=sudo
need=""; for p in iverilog yosys ngspice qemu-system-x86 "$@"; do dpkg -s "$p" >/dev/null 2>&1 || need="$need $p"; done
[ -z "$need" ] || { $S apt-get update -qq; $S apt-get install -y -qq --no-install-recommends $need >/dev/null; }
python3 -c "import numpy, scipy, sklearn" 2>/dev/null || pip install -q numpy scipy scikit-learn
echo "Hardware tools ready"
