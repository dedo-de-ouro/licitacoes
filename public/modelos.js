// Textos prontos para falar com o órgão. O que o app não sabe fica entre colchetes.
const falta = (v, nome) => (v ? String(v) : `[${nome}]`);
const dataBr = (d) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '');
const reais = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const MODELOS = {
  esclarecimento: 'Pedido de esclarecimento', impugnacao: 'Impugnação do edital', proposta: 'Proposta de preços',
  intencao: 'Intenção de recurso', recurso: 'Razões do recurso', cobranca: 'Cobrança de pagamento', atestado: 'Pedido de atestado',
};

/** Texto do modelo. s: licitação salva; e: dados da empresa; hoje: "2026-12-22". */
export function modelo(id, s, e = {}, hoje = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10)) {
  const f = s.ficha ?? {}, l = s.licitacao ?? {};
  const orgao = falta(l.orgao ?? f.orgao, 'órgão'), objeto = falta(l.objeto ?? f.objeto, 'objeto');
  const processo = `${falta(f.modalidade ?? l.modalidade, 'modalidade')} nº ${falta(f.numero ?? l.numero, 'número')}${f.processo ? `, processo ${f.processo}` : ''}`;
  const empresa = `${falta(e.razao, 'razão social')}, CNPJ ${falta(e.cnpj, 'CNPJ')}`;
  const cabeca = (titulo) => `${titulo}\n\nÀ equipe de licitações: ${orgao}\nReferência: ${processo}\nObjeto: ${objeto}\n`;
  const fim = `\n${falta(e.cidade, 'cidade')}, ${dataBr(hoje)}\n\n${falta(e.representante, 'nome do representante')}\n${falta(e.razao, 'razão social')}\n${[e.telefone, e.email].filter(Boolean).join(', ') || '[telefone e e-mail]'}`;
  const textos = {
    esclarecimento: () => `${cabeca('PEDIDO DE ESCLARECIMENTO')}
A empresa ${empresa}, interessada em participar, pede os esclarecimentos abaixo, com base no art. 164 da Lei nº 14.133/2021:

1. Item [número] do [edital ou termo de referência]: "[copie o trecho]".
   Pergunta: [escreva a dúvida de um jeito que dê para responder com sim, não ou um número]

2. Item [número]: "[copie o trecho]".
   Pergunta: [dúvida]
${fim}`,
    impugnacao: () => `${cabeca('IMPUGNAÇÃO AO EDITAL')}
A empresa ${empresa}, apresenta impugnação ao edital, com base no art. 164 da Lei nº 14.133/2021.

1. O que o edital exige
Item [número]: "[copie o trecho]".

2. Por que a exigência é irregular
[Explique com fatos: a lei que ela contraria, ou por que só um fornecedor consegue atender. Cite marcas ou empresas que ficam de fora.]

3. Pedido
Que o item [número] seja [retirado ou alterado para: "..."] e que, se a mudança afetar as propostas, o edital seja publicado de novo com a reabertura do prazo (art. 55, § 1º).
${fim}`,
    proposta: () => `${cabeca('PROPOSTA DE PREÇOS')}
Empresa: ${empresa}
Endereço: ${falta(e.endereco, 'endereço')}

Item | Descrição, marca e modelo | Unidade | Quantidade | Preço unitário | Preço total
[1] | [descrição igual à do edital, marca e modelo] | [un.] | [qtd.] | [R$] | [R$]

Valor total: ${f.final ?? f.ofertado ? reais(f.final ?? f.ofertado) : '[R$ e por extenso]'}
Validade da proposta: ${falta(f.validade, 'prazo do edital, por exemplo 60 dias')}
Prazo de entrega: ${falta(f.entrega, 'prazo do edital')}
Local de entrega: ${falta(f.local, 'local do edital')}
Dados bancários: [banco, agência e conta]

Declaramos que os preços incluem todos os custos, como tributos, frete, encargos e o atendimento dos direitos trabalhistas (art. 63, § 1º, da Lei nº 14.133/2021), e que conhecemos e aceitamos as condições do edital.
${fim}`,
    intencao: () => `A empresa ${empresa} manifesta a intenção de recorrer da decisão que [classificou, desclassificou, habilitou ou inabilitou] a empresa [nome], no item [número], porque [motivo em uma frase, citando o item do edital]. As razões serão apresentadas no prazo do art. 165 da Lei nº 14.133/2021.`,
    recurso: () => `${cabeca('RECURSO ADMINISTRATIVO')}
A empresa ${empresa}, apresenta as razões do recurso, com base no art. 165 da Lei nº 14.133/2021. A intenção de recorrer foi registrada em [data].

1. A decisão
[Qual decisão, de que dia, sobre qual item.]

2. Por que deve ser revista
[O que o edital exige (item e trecho), o que consta na proposta ou no documento (página) e por que não bate.]

3. Pedido
Que a decisão seja reformada para [desclassificar, inabilitar ou reabilitar a empresa tal] e que a disputa siga pela ordem de classificação. Se não houver reconsideração, que o recurso seja enviado à autoridade superior.
${fim}`,
    cobranca: () => `${cabeca('PEDIDO DE PAGAMENTO')}
Contrato ou ata: ${falta(f.contrato, 'número')}
Empenho: ${falta(f.empenho, 'número')}

A empresa ${empresa} entregou o objeto em [data], com recebimento assinado por [nome], e emitiu a nota fiscal nº [número], de [data], no valor de [R$]. O prazo combinado (${falta(f.pagamento, 'prazo de pagamento do contrato')}) já passou e o pagamento não foi identificado.

Pedimos a previsão de pagamento e a posição da nota na ordem cronológica, que o órgão deve publicar todo mês (art. 141, § 3º, da Lei nº 14.133/2021). Se faltar algum documento, avisem qual.
${fim}`,
    atestado: () => `${cabeca('PEDIDO DE ATESTADO DE CAPACIDADE TÉCNICA')}
A empresa ${empresa} concluiu a entrega do contrato ${falta(f.contrato, 'número')} e pede a emissão de atestado de capacidade técnica, em papel timbrado e assinado, com:

- nome e CNPJ do órgão e da empresa;
- descrição do que foi entregue, com quantidades e valores;
- período de execução;
- declaração de que a entrega foi satisfatória;
- nome, cargo e contato de quem assina.
${fim}`,
  };
  return textos[id]?.() ?? '';
}
