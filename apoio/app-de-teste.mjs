// Abre uma cópia do app com API simulada, sem tocar nas contas nem na chave de verdade.
// Uso: node apoio/app-de-teste.mjs <pasta vazia> [porta]. Com --sem-credito no fim, a API recusa por falta de saldo.
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { apiFalsa } from './api-falsa.js';

const pasta = resolve(process.argv[2]);
mkdirSync(pasta, { recursive: true });
const api = await apiFalsa({ semCredito: process.argv.includes('--sem-credito'), espera: 400 });
Object.assign(process.env, { ANTHROPIC_BASE_URL: api.url, PORT: process.argv[3] ?? '4174', BANCO: join(pasta, 'teste.db'), ARQUIVO_IA: join(pasta, 'ia.json') });
await import('../src/servidor.js');
