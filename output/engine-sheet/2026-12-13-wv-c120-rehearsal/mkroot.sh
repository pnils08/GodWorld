#!/bin/bash
# mkroot.sh <src-tree> <root>: a scratch root the page build and check can run in, reading the test week only
set -e
SRC=$1; R=$2; REPO=/root/GodWorld
mkdir -p $R/scripts $R/output
rm -rf $R/world-view; mkdir -p $R/world-view
cp $SRC/world-view/*.js $SRC/world-view/template.html $R/world-view/
cp -r $SRC/world-view/tools $R/world-view/ 2>/dev/null || true
cp $SRC/scripts/*.js $R/scripts/
for d in utilities docs archive node_modules lib schemas $(cd $REPO && ls -d phase*); do ln -sfn $REPO/$d $R/$d; done
ln -sfn $REPO/output/exchanges $R/output/exchanges
ln -sfn $REPO/output/truesource_cards.json $R/output/truesource_cards.json
