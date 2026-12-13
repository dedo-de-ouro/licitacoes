import { inflateRawSync } from 'node:zlib';

const LIMITE = 300 * 1024 * 1024; // evita "zip bomb"

/** Lê um ZIP em memória e devolve [{ nome, dados }]. Nada é gravado em disco. */
export function lerZip(buf) {
  let fim = buf.length - 22;
  while (fim >= 0 && buf.readUInt32LE(fim) !== 0x06054b50) fim--;
  if (fim < 0) throw new Error('ZIP inválido');
  const total = buf.readUInt16LE(fim + 10);
  let p = buf.readUInt32LE(fim + 16);
  const saida = [];
  let soma = 0;
  for (let i = 0; i < total; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('ZIP corrompido');
    const metodo = buf.readUInt16LE(p + 10);
    const tam = buf.readUInt32LE(p + 20);
    const nNome = buf.readUInt16LE(p + 28);
    const nExtra = buf.readUInt16LE(p + 30);
    const nCom = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const nome = buf.toString('utf8', p + 46, p + 46 + nNome);
    const ini = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const bruto = buf.subarray(ini, ini + tam);
    if (!nome.endsWith('/')) {
      if (metodo !== 0 && metodo !== 8) throw new Error(`Compressão ZIP não suportada: ${metodo}`);
      const dados = metodo === 0 ? bruto : inflateRawSync(bruto, { maxOutputLength: LIMITE });
      soma += dados.length;
      if (soma > LIMITE) throw new Error('ZIP grande demais');
      saida.push({ nome, dados });
    }
    p += 46 + nNome + nExtra + nCom;
  }
  return saida;
}
