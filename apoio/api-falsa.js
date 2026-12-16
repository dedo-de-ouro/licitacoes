// Imita só o necessário da API da Anthropic, para testar sem rede e sem custo.
import { createServer } from 'node:http';

export async function apiFalsa({ resposta, parada = 'end_turn', status = 200, erro, porta = 0, espera = 0, blocos, semCredito = false }) {
  const pedidos = [];
  const servidor = createServer(async (req, res) => {
    let corpo = '';
    for await (const p of req) corpo += p;
    pedidos.push({ caminho: req.url, cabecalhos: req.headers, corpo: corpo ? JSON.parse(corpo) : null });
    const json = (s, d) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(d)); };
    if (status !== 200) return json(status, { type: 'error', error: erro });
    if (req.url.startsWith('/v1/models/')) return json(200, { id: req.url.split('/').pop(), type: 'model', display_name: 'Teste' });
    if (semCredito) return json(400, { type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API' } });
    if (req.url.includes('count_tokens')) return json(200, { input_tokens: 110_000 });
    await new Promise((r) => setTimeout(r, espera));
    if (!JSON.parse(corpo).stream) return json(200, { id: 'msg_teste', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'text', text: 'ok' }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 12, output_tokens: 4 } });
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const evento = (d) => res.write(`event: ${d.type}\ndata: ${JSON.stringify(d)}\n\n`);
    const usage = { input_tokens: 110_000, output_tokens: 6_000 };
    evento({ type: 'message_start', message: { id: 'msg_teste', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { ...usage, output_tokens: 1 } } });
    (blocos ?? [{ type: 'text', text: JSON.stringify(resposta ?? {}) }]).forEach((bloco, index) => {
      const [vazio, campo, conteudo] = bloco.type === 'text' ? [{ ...bloco, text: '' }, 'text_delta', bloco.text] : bloco.type === 'tool_use' ? [{ ...bloco, input: {} }, 'input_json_delta', JSON.stringify(bloco.input)] : [bloco];
      evento({ type: 'content_block_start', index, content_block: vazio });
      for (let i = 0; i < (conteudo?.length ?? 0); i += 400) evento({ type: 'content_block_delta', index, delta: { type: campo, [campo === 'text_delta' ? 'text' : 'partial_json']: conteudo.slice(i, i + 400) } });
      evento({ type: 'content_block_stop', index });
    });
    evento({ type: 'message_delta', delta: { stop_reason: parada, stop_sequence: null }, usage });
    evento({ type: 'message_stop' });
    res.end();
  });
  await new Promise((r) => servidor.listen(porta, '127.0.0.1', r));
  return { pedidos, url: `http://127.0.0.1:${servidor.address().port}`, fechar: () => servidor.close() };
}
