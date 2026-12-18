import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');

function withExtension(file) {
  if (existsSync(file)) {
    return file;
  }
  if (existsSync(`${file}.ts`)) {
    return `${file}.ts`;
  }
  if (existsSync(`${file}.tsx`)) {
    return `${file}.tsx`;
  }
  return file;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const file = withExtension(path.join(root, specifier.slice(2)));
    return nextResolve(pathToFileURL(file).href, context);
  }
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL) {
    const file = withExtension(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier));
    if (file.endsWith('.ts') || file.endsWith('.tsx')) {
      return nextResolve(pathToFileURL(file).href, context);
    }
  }
  return nextResolve(specifier, context);
}
