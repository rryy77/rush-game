// Build an offline edition, including all fonts, art and license notices.
import { build } from 'vite'
import { readFileSync, writeFileSync } from 'node:fs'
const { output } = await build({
  base: './',
  build: { write: false, assetsInlineLimit: 1000000, rolldownOptions: { output: { codeSplitting: false } } },
})
const data = (file, mime) => 'data:' + mime + ';base64,' + readFileSync('public/' + file).toString('base64')
const css = output.find((x) => x.fileName.endsWith('.css')).source
const js = output.find((x) => x.isEntry).code
const page = output
  .find((x) => x.fileName === 'index.html')
  .source.replace('./train.svg', data('train.svg', 'image/svg+xml'))
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
  .replace(
    /<script type="module"[^>]+><\/script>/,
    () => '<script type="module">' + js.replace(/<\/script/gi, '<\\/script') + '</script>',
  )
const notices = readFileSync('public/credits.txt', 'utf8')
writeFileSync('morning-rush.html', page + '\n<!--\n' + notices + '\n-->')
