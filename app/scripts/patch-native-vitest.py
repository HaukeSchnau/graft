# PROTOTYPE: swap NativeVitest's React Native compiler (flow-remove-types +
# sucrase) for Babel with flow-parser, which handles React Native 0.88's Flow
# component syntax and match expressions. Idempotent.
import re
import sys

path = sys.argv[1]
s = open(path).read()
if '"1-graft-babel"' in s:
    sys.exit(0)

start = s.index("  let removeTypes;")
end = s.index("const compile = file =>")
compiler = '''  // PROTOTYPE (Graft): React Native 0.88 uses Flow component syntax and match
  // expressions, which flow-remove-types can't parse. Compile it the way
  // Expo's Metro does: Babel with flow-parser.
  let babel;
  try {
    babel = require("@babel/core");
  } catch (cause) {
    throw new Error("NativeVitest (Graft patch) needs @babel/core.", { cause });
  }
  const plugins = [
    require.resolve("flow-parser/babel-plugin", { paths: [root] }),
    require.resolve("@babel/plugin-transform-flow-strip-types", { paths: [root] }),
    [require.resolve("@babel/plugin-transform-react-jsx", { paths: [root] }), { runtime: "automatic" }],
    require.resolve("@babel/plugin-transform-modules-commonjs", { paths: [root] })
  ];
  return compiler = (source, file) => babel.transformSync(source, {
    filename: file,
    babelrc: false,
    configFile: false,
    sourceType: "module",
    plugins
  }).code;
};
'''
s = s[:start] + compiler + s[end:]
s = re.sub(r'const version = "[^"]*";', 'const version = "1-graft-babel";', s)
open(path, "w").write(s)
