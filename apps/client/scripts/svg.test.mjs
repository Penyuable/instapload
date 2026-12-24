import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svgRoot = dirname(require.resolve('react-native-svg/package.json'));
const bundle = await build({absWorkingDir:root,entryPoints:[join(root,'src/PlatformDonut.tsx')],bundle:true,resolveExtensions:['.web.js','.js','.web.tsx','.tsx','.ts','.json'],platform:'node',format:'cjs',write:false,jsx:'automatic',external:['react','react-dom','react-dom/*'],alias:{'react-native':require.resolve('react-native-web'),'@react-native/assets-registry/registry':require.resolve('react-native-web/asset-registry'),'react-native-svg':join(svgRoot,'lib/module/elements.web.js')}});
const directory=join(root,'.expo','tests'); await mkdir(directory,{recursive:true});
const file=join(directory,`donut-${randomUUID()}.cjs`);await writeFile(file,bundle.outputFiles[0].contents);
let PlatformDonut;
try {({PlatformDonut}=require(file));} finally {await unlink(file);}

test('actual SVG component renders for web without invalid transform-origin DOM props',()=>{
 const errors=[];const original=console.error;console.error=(...args)=>errors.push(args.join(' '));
 let markup;
 try {markup=renderToStaticMarkup(React.createElement(PlatformDonut,{total:1200,share:0.4}));}finally{console.error=original;}
 assert.match(markup,/transform="rotate\(-90 72\.5 72\.5\)"/);
 assert.doesNotMatch(markup,/transform-origin/);
 assert.deepEqual(errors,[]);
});
test('no provider metrics renders an unavailable state and no invented platform share',()=>{
 const markup=renderToStaticMarkup(React.createElement(PlatformDonut,{total:null,share:0}));
 assert.match(markup,/belum ada views/);assert.doesNotMatch(markup,/stroke-dasharray/);
});
