#!/bin/sh
# Copy the shared app (repo root) into each girl's own page and lock that page to her.
# Edit the files in the repo root, then run:  sh sync-girl-pages.sh
set -e
cd "$(dirname "$0")"
FILES="index.html app.js styles.css magic.css dec9.css sw.js icon.svg manifest.webmanifest README.md ADDITIONAL-ASSETS.md info.txt"
for pair in addelyn:addy:Addy alexis:lexie:Lexie; do
  dir=${pair%%:*}; rest=${pair#*:}; id=${rest%%:*}; short=${rest#*:}
  mkdir -p "$dir"
  for f in $FILES; do cp "$f" "$dir/$f"; done
  for d in assets audio generated; do rm -rf "$dir/$d"; cp -R "$d" "$dir/$d"; done
  sed -i.bak -e "s#<html lang=\"en\">#<html lang=\"en\" data-driver=\"$id\">#" \
    -e "s#<title>My Truck · Addy \&amp; Lexie</title>#<title>My Truck · $short</title>#" \
    -e "s#<title>My Truck · Addy & Lexie</title>#<title>My Truck · $short</title>#" "$dir/index.html"
  sed -i.bak -e "s#\"name\": \"My Truck — Addy & Lexie\"#\"name\": \"$short's Truck\"#" \
    -e "s#\"short_name\": \"My Truck\"#\"short_name\": \"$short's Truck\"#" "$dir/manifest.webmanifest"
  rm -f "$dir/index.html.bak" "$dir/manifest.webmanifest.bak"
done
echo "Synced addelyn/ and alexis/"
