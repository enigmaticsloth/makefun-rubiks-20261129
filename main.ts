const code = require('zlib').brotliDecompressSync(require('fs').readFileSync(__dirname + '/solver.br'));
Function('require', code)(require);
