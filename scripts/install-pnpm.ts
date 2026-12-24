// Instala o pnpm na versão exata do `packageManager`, sem Corepack (o Node 25+ não o traz),
// e confere o `pnpm --version`. Roda antes do `pnpm install`: só módulos do Node.
// Uso: node scripts/install-pnpm.ts [--check] [pasta-do-package.json]
import { type ExecFileSyncOptionsWithStringEncoding, execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PACKAGE_MANAGER_PATTERN = /^pnpm@(\d+\.\d+\.\d+)(\+sha512\.[0-9a-f]+)?$/;

export function pnpmVersionFrom(packageManager: string | undefined): string {
  const version = PACKAGE_MANAGER_PATTERN.exec(packageManager ?? "")?.[1];
  if (!version) {
    throw new Error(
      `packageManager precisa ser pnpm@<major.minor.patch> exato (recebido: ${packageManager})`,
    );
  }
  return version;
}

export function assertPnpmVersion(expected: string, found: string | null): void {
  if (found !== expected) {
    throw new Error(
      `pnpm --version é ${found ?? "inexistente"}; o packageManager pede ${expected}`,
    );
  }
}

// No Windows, npm e pnpm são scripts .cmd, que só abrem por um shell. A linha é montada só
// com texto fixo e com a versão validada por PACKAGE_MANAGER_PATTERN, então não há injeção.
function run(commandLine: string): string {
  const [command = "", ...args] = commandLine.split(" ");
  const options: ExecFileSyncOptionsWithStringEncoding = {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  };
  const output =
    process.platform === "win32"
      ? execFileSync(commandLine, { ...options, shell: true })
      : execFileSync(command, args, options);
  return output.trim();
}

function installedPnpmVersion(): string | null {
  try {
    return run("pnpm --version");
  } catch {
    // pnpm ausente: assertPnpmVersion falha com a mensagem certa.
    return null;
  }
}

function main(argv: string[]): void {
  const folder = argv.find((arg) => !arg.startsWith("--")) ?? ".";
  const manifest = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as {
    packageManager?: string;
  };
  const version = pnpmVersionFrom(manifest.packageManager);
  if (!argv.includes("--check")) {
    run(`npm install --global --ignore-scripts pnpm@${version}`);
  }
  assertPnpmVersion(version, installedPnpmVersion());
  process.stdout.write(`pnpm ${version}\n`);
}

if (resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
}
