export LC_ALL=C; T=$(mktemp -d); i=0
while IFS= read -r line; do i=$((i+1)); echo "=== $i"; mkdir "$T/$i"; printf '%s\n' "$line" > "$T/c$i"
( cd "$T/$i"; umask 022; set +H; . "$T/c$i" ) 2>/dev/null | cat; done
chmod -R u+rwx "$T"; case "$T" in /tmp/tmp.*) rm -rf "$T";; esac
