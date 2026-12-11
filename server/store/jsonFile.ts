import fs from 'node:fs';
import path from 'node:path';

/** Persistência simples em arquivo JSON (gravação atômica). */
export function jsonFile<T>(file: string, fallback: T) {
  return {
    read(): T {
      try {
        return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
      } catch {
        return fallback;
      }
    },
    write(value: T): void {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
      fs.renameSync(tmp, file);
    },
  };
}
