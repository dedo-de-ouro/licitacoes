// Gera o instalador do Windows em saida/. Uso: npm run instalador (ou "-- --sem-instalador" para só montar a pasta).
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), SAIDA = join(RAIZ, 'saida'), PASTA = join(SAIDA, 'pasta'), APP = join(PASTA, 'app');
const { version } = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8'));
const rodar = (programa, ...args) => execFileSync(programa, args, { cwd: join(RAIZ, 'instalador'), stdio: ['ignore', 'inherit', 'inherit'] });
if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Gere em um Windows de 64 bits, com Node x64.');

rmSync(PASTA, { recursive: true, force: true });
mkdirSync(APP, { recursive: true });

// Só o que o app precisa. A lista é fechada para nunca levar conta, banco, chave ou .env deste computador.
for (const item of ['src', 'public', 'package.json', 'LICENSE', 'dados/mapas', 'dados/catalogo.json', 'dados/estradas-sc.json', 'dados/municipios.json']) cpSync(join(RAIZ, item), join(APP, item), { recursive: true });
execFileSync(process.env.ComSpec, ['/d', '/c', 'npm ls --omit=dev'], { cwd: RAIZ, stdio: 'ignore' }); // falha se faltar dependência
const FORA = new Set(['.ts', '.mts', '.cts', '.map', '.md']);
cpSync(join(RAIZ, 'node_modules'), join(APP, 'node_modules'), { recursive: true, filter: (f) => /licen[cs]e/i.test(f) || !FORA.has(extname(f)) });

// O Node vai junto: o cliente não instala mais nada.
cpSync(process.execPath, join(PASTA, 'node.exe'));
const licenca = join(RAIZ, 'instalador', 'node-LICENSE.txt');
if (!existsSync(licenca)) throw new Error(`Falta ${licenca}. Baixe de https://github.com/nodejs/node/blob/${process.version}/LICENSE`);
cpSync(licenca, join(PASTA, 'node-LICENSE.txt'));

const info = join(SAIDA, 'versao.cs');
writeFileSync(info, `using System.Reflection;
[assembly: AssemblyTitle("Licitações")]
[assembly: AssemblyProduct("Licitações")]
[assembly: AssemblyVersion("${version}.0")]
[assembly: AssemblyFileVersion("${version}.0")]
`);
rodar(join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'), '/nologo', '/codepage:65001', '/target:winexe', '/platform:x64', '/optimize', '/warnaserror',
  '/win32icon:licitacoes.ico', '/win32manifest:licitacoes.manifest', '/r:System.Windows.Forms.dll', '/r:System.Drawing.dll', `/out:${join(PASTA, 'Licitacoes.exe')}`, 'Licitacoes.cs', info);
console.log(`Pasta pronta: ${PASTA}`);

if (!process.argv.includes('--sem-instalador')) {
  const iscc = [process.env.ISCC, ...[process.env['ProgramFiles(x86)'], process.env.ProgramFiles, join(process.env.LOCALAPPDATA, 'Programs')].map((p) => join(p, 'Inno Setup 6', 'ISCC.exe'))].find((p) => p && existsSync(p));
  if (!iscc) throw new Error('Falta o Inno Setup 6: winget install JRSoftware.InnoSetup');
  rodar(iscc, '/Qp', `/DVersao=${version}`, `/DPasta=${PASTA}`, `/DSaida=${SAIDA}`, 'licitacoes.iss');
  console.log(`Instalador pronto: ${join(SAIDA, `Licitacoes-${version}-instalador.exe`)}`);
}
