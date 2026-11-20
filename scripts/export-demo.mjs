import ts from "typescript";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const file = ts.createSourceFile(
  "demo.ts",
  readFileSync("src/demo.ts", "utf8"),
  ts.ScriptTarget.Latest,
  true,
);
mkdirSync("public/demo", { recursive: true });
for (const statement of file.statements)
  if (ts.isVariableStatement(statement))
    for (const declaration of statement.declarationList.declarations)
      if (declaration.name.getText(file) === "demoFiles")
        for (const row of declaration.initializer.expression.elements) {
          const [name, text] = row.elements.map((e) => e.text);
          writeFileSync(`public/demo/${name}`, text);
        }
