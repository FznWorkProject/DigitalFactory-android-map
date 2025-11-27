rm -rf build
rm -rf dist
npm run build:test
mv build dist
pack-dist dist dist