// Onde o app grava. Sem a variável, junto do código; instalado, o programa aponta para a pasta do usuário.
import { mkdirSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const GRAVADOS = process.env.PASTA_DADOS ? pathToFileURL(resolve(process.env.PASTA_DADOS) + sep) : new URL('../dados/', import.meta.url);
mkdirSync(GRAVADOS, { recursive: true });
/** Caminho de um arquivo gravado pelo app. */
export const gravado = (nome) => fileURLToPath(new URL(nome, GRAVADOS));
