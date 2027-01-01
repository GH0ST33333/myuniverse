// npm run build  -> assets/universe.js
// npm start      -> the same, rebuilt whenever you save, at http://localhost:8000
import { build, context } from 'esbuild';
const o = { entryPoints: ['src/page.js'], bundle: true, minify: true, format: 'iife', globalName: 'AnkitaGarden', outfile: 'assets/universe.js', target: 'es2020', loader: { '.webp': 'dataurl' }, legalComments: 'eof', logLevel: 'info' };
if (process.argv.includes('--serve')) { const c = await context(o); await c.watch(); const { port } = await c.serve({ servedir: '.', port: 8000 }); console.log(`Open http://localhost:${port}`); }
else await build(o);
