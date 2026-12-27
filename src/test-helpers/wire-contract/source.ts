/** Reads the source text of the cases (and of core's public surface) with the TypeScript parser. */
import {readdirSync, readFileSync} from 'node:fs';
import {join, relative, sep} from 'node:path';
import ts from 'typescript';

/** A source file with `\n` line ends, whatever the checkout has: its text goes into the contract. */
export const readSource = (path: string): string =>
  readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');

const parse = (path: string): ts.SourceFile =>
  ts.createSourceFile(path, readSource(path), ts.ScriptTarget.ES2022, true);

const CASE_CALLS = new Set(['wire', 'sent', 'refused', 'answers', 'turtle', 'hashes', 'syncs', 'fails']);

/** Drop the indentation of the line `start` is on from every following line. */
function dedent(file: ts.SourceFile, start: number, end: number): string {
  const lineStart = file.text.lastIndexOf('\n', start - 1) + 1;
  const indent = /^ */.exec(file.text.slice(lineStart))[0].length;
  return file.text
    .slice(start, end)
    .split('\n')
    .map((line, i) => (i === 0 ? line : line.slice(Math.min(indent, /^ */.exec(line)[0].length))))
    .join('\n');
}

/** The text of a case's query: the expression of its arrow function, or the statements of its block. */
function bodyText(file: ts.SourceFile, fn: ts.ArrowFunction): string {
  const body = fn.body;
  if (!ts.isBlock(body)) return dedent(file, body.getStart(file), body.getEnd());
  const {statements} = body;
  return dedent(file, statements[0].getStart(file), statements[statements.length - 1].getEnd());
}

/** Calls `found` with `<feature id>/<case id>` and the function of every case of a case file. */
function visitCases(file: ts.SourceFile, found: (key: string, run: ts.ArrowFunction) => void): void {
  const visit = (node: ts.Node, feature: string | undefined): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const name = node.expression.text;
      const [id, , run] = node.arguments;
      if (name === 'feature' && ts.isStringLiteral(id)) feature = id.text;
      if (CASE_CALLS.has(name) && run && ts.isStringLiteral(id) && ts.isArrowFunction(run)) return found(`${feature}/${id.text}`, run);
    }
    ts.forEachChild(node, (child) => visit(child, feature));
  };
  visit(file, undefined);
}

/** `<feature id>/<case id>` → the query's source text, for one case file. */
export function readCaseSources(path: string): Map<string, string> {
  const file = parse(path);
  const out = new Map<string, string>();
  visitCases(file, (key, run) => {
    if (out.has(key)) throw new Error(`The wire contract has two cases named ${key}.`);
    out.set(key, bodyText(file, run));
  });
  return out;
}

export interface InstanceCall {
  name: string;
  /** `path#Declaration` under `src/` of every type that declares the method; none when the receiver is `any`. */
  owners: string[];
}

/** `<feature id>/<case id>` → the methods its query calls, told apart by the type they are called on. */
export function readInstanceCalls(directory: string): Map<string, InstanceCall[]> {
  const root = process.cwd();
  const paths = readdirSync(join(root, directory)).filter((name) => name.endsWith('.ts')).map((name) => join(root, directory, name));
  const {options} = ts.getParsedCommandLineOfConfigFile(join(root, 'tsconfig-tests.json'), {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: ({messageText}) => {
      throw new Error(ts.flattenDiagnosticMessageText(messageText, '\n'));
    },
  });
  const program = ts.createProgram(paths, options);
  const checker = program.getTypeChecker();
  const ownerOf = (declaration: ts.Declaration): string => {
    const {parent} = declaration;
    const name = (ts.isClassLike(parent) || ts.isInterfaceDeclaration(parent)) && parent.name ? parent.name.text : '';
    return `${relative(join(root, 'src'), declaration.getSourceFile().fileName).split(sep).join('/')}#${name}`;
  };
  const out = new Map<string, InstanceCall[]>();
  for (const path of paths) {
    visitCases(program.getSourceFile(path), (key, run) => {
      const calls: InstanceCall[] = [];
      const visit = (node: ts.Node): void => {
        if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
          const {name} = node.expression;
          calls.push({name: name.text, owners: (checker.getSymbolAtLocation(name)?.declarations ?? []).map(ownerOf)});
        }
        ts.forEachChild(node, visit);
      };
      visit(run.body);
      out.set(key, calls);
    });
  }
  return out;
}

const isHidden = (member: ts.ClassElement | ts.TypeElement): boolean =>
  ts.canHaveModifiers(member) &&
  !!ts.getModifiers(member)?.some(
    (m) => m.kind === ts.SyntaxKind.PrivateKeyword || m.kind === ts.SyntaxKind.ProtectedKeyword,
  );

/** The public member names a class, interface or `const x = {…}` declares itself. */
export function readMembers(path: string, declaration: string): string[] {
  const file = parse(path);
  const names = new Set<string>();
  const add = (name: ts.PropertyName | undefined) => {
    if (name && (ts.isIdentifier(name) || ts.isStringLiteral(name)) && !name.text.startsWith('_')) names.add(name.text);
  };
  let found = false;
  const visit = (node: ts.Node): void => {
    if ((ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node)) && node.name?.text === declaration) {
      found = true;
      for (const member of node.members) if (!isHidden(member)) add(member.name);
      return;
    }
    const isAlias = ts.isTypeAliasDeclaration(node) && node.name.text === declaration && ts.isTypeLiteralNode(node.type);
    if (isAlias) {
      found = true;
      for (const member of (node.type as ts.TypeLiteralNode).members) add(member.name);
      return;
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === declaration && node.initializer) {
      let value = node.initializer;
      while (ts.isAsExpression(value)) value = value.expression;
      if (ts.isObjectLiteralExpression(value)) {
        found = true;
        for (const property of value.properties) add(property.name);
        return;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  if (!found) throw new Error(`${path} declares no ${declaration}; update the coverage list of the wire contract.`);
  return [...names];
}

/** The names of the functions a module exports. */
export function readFunctions(path: string): string[] {
  const names = parse(path).statements.flatMap((node) =>
    ts.isFunctionDeclaration(node) && node.name && ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
      ? [node.name.text]
      : [],
  );
  return [...new Set(names)];
}

/** The file without its comments, and without the lines they leave empty. */
function withoutComments(file: ts.SourceFile): ts.SourceFile {
  const {text} = file;
  const comments = new Map<number, number>();
  const visit = (node: ts.Node): void => {
    for (const {pos, end} of ts.getLeadingCommentRanges(text, node.pos) ?? []) comments.set(pos, end);
    for (const {pos, end} of ts.getTrailingCommentRanges(text, node.end) ?? []) comments.set(pos, end);
    node.getChildren(file).forEach(visit);
  };
  visit(file);
  let out = '';
  let from = 0;
  for (const [pos, end] of [...comments].sort(([a], [b]) => a - b)) {
    if (pos < from) continue;
    out += text.slice(from, pos).replace(/[ \t]+$/, '');
    from = end;
    if (out.endsWith('\n') && text[from] === '\n') from++;
  }
  return ts.createSourceFile(file.fileName, out + text.slice(from), ts.ScriptTarget.ES2022, true);
}

/** `<class name>` → the class's source text with its decorators, for the classes of one file. */
export function readClassSources(path: string, {comments}: {comments: boolean}): Map<string, string> {
  const file = comments ? parse(path) : withoutComments(parse(path));
  const out = new Map<string, string>();
  for (const node of file.statements) {
    if (ts.isClassDeclaration(node) && node.name) out.set(node.name.text, dedent(file, node.getStart(file), node.getEnd()));
  }
  return out;
}

/** The expression without the parentheses and casts around it. */
function unwrap(node: ts.Expression): ts.Expression {
  return ts.isParenthesizedExpression(node) || ts.isAsExpression(node) ? unwrap(node.expression) : node;
}

/** The names a piece of code refers to, without property names, keys and strings. */
function references(node: ts.Node, out = new Set<string>()): Set<string> {
  if (ts.isIdentifier(node)) {
    out.add(node.text);
  } else if (ts.isPropertyAccessExpression(node)) {
    references(node.expression, out);
  } else if (ts.isPropertyAssignment(node)) {
    if (ts.isComputedPropertyName(node.name)) references(node.name, out);
    references(node.initializer, out);
  } else {
    ts.forEachChild(node, (child) => void references(child, out));
  }
  return out;
}

/** The module's own constants (not its helper functions) that `node` uses, each once, after the ones it uses itself. */
function constantsOf(file: ts.SourceFile, node: ts.Node, done = new Set<string>()): string {
  const used = references(node);
  return file.statements
    .flatMap((statement) =>
      ts.isVariableStatement(statement) && !ts.getModifiers(statement)?.length ? [...statement.declarationList.declarations] : [],
    )
    .map(({name, initializer}) => {
      const constant = name.getText(file);
      if (!initializer || ts.isArrowFunction(initializer) || !used.has(constant) || done.has(constant)) return '';
      done.add(constant);
      const value = dedent(file, initializer.getStart(file), initializer.getEnd());
      return `${constantsOf(file, initializer, done)}const ${constant} = ${value};\n`;
    })
    .join('');
}

/** The keys of the objects written in some functions of a module, but for `except`. */
export function readObjectKeys(path: string, functions: string[], except: string[]): string[] {
  const keys = new Set<string>();
  const visit = (node: ts.Node): void => {
    if (ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)) keys.add((node.name as ts.Identifier).text);
    ts.forEachChild(node, visit);
  };
  const found = parse(path).statements.filter((node) => ts.isFunctionDeclaration(node) && functions.includes(node.name?.text));
  if (found.length !== functions.length) throw new Error(`${path} lacks one of ${functions.join(', ')}.`);
  found.forEach(visit);
  return [...keys].filter((key) => !except.includes(key));
}

/** `<member name>` → the source text of the query it builds, for an exported `const declaration = {name: () => query}`. */
export function readFactorySources(path: string, declaration: string): Map<string, string> {
  const file = parse(path);
  const out = new Map<string, string>();
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    const variable = statement.declarationList.declarations.find((d) => d.name.getText(file) === declaration);
    if (!variable?.initializer || !ts.isObjectLiteralExpression(variable.initializer)) continue;
    for (const property of variable.initializer.properties) {
      if (!ts.isPropertyAssignment(property)) continue;
      const build = unwrap(property.initializer);
      if (ts.isArrowFunction(build)) out.set(property.name.getText(file), constantsOf(file, build) + bodyText(file, build));
    }
  }
  return out;
}
