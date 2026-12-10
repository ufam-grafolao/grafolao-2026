/**
 * Grafo de Confrontos: conectividade, ciclos de Johnson e caminho mais longo
 * (pedidos da orientadora em 26/11/2026), a partir dos CSVs anonimizados de data/.
 *
 * Usa as MESMAS funções puras do backend: arestasDeConfrontos / confrontosBrutos
 * (o grafo que a API monta, com a regra da ausência) e as de
 * grafo-confrontos.conectividade.ts. Tudo no grafo dirigido; as versões não
 * dirigidas aparecem só como comparação.
 *
 * Uso (na raiz do repositório):
 *   npx tsx analise/confrontos-conectividade.ts
 * Saída: terminal e analise/resultados/confrontos-conectividade.md
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { carregarDados, densidade, pct } from './lib/dados.js'
import {
  arestasDeConfrontos,
  caminhoMaisLongo,
  confrontosBrutos,
  type BaseConfrontos,
} from '../apps/backend/src/modules/grafo-confrontos/grafo-confrontos.algoritmos.js'
import {
  caminhoMaisLongoComLimite,
  caminhoTemporalMaisLongo,
  ciclosJohnson,
  componentesConexasNaoDirigidas,
  componentesFortementeConexas,
  conectividadeNaoDirigida,
  pontosDeArticulacao,
  resumoConectividade,
} from '../apps/backend/src/modules/grafo-confrontos/grafo-confrontos.conectividade.js'
import { ordenarRodadasPorData } from '../apps/backend/src/shared/utils/ordenar-rodadas.js'

const ORCAMENTO_JOHNSON_MS = Number(process.env.ORCAMENTO_JOHNSON_MS ?? 30_000)
const ORCAMENTO_CAMINHO_MS = Number(process.env.ORCAMENTO_CAMINHO_MS ?? 10_000)

const { usuarios, jogos, palpites } = carregarDados()
const encerrados = jogos.filter(j => j.status === 'ENCERRADO')
const base: BaseConfrontos = { jogos: encerrados, palpites, usuarios }

const totalPalpites = new Map<string, number>()
for (const p of palpites) totalPalpites.set(p.usuarioId, (totalPalpites.get(p.usuarioId) ?? 0) + 1)

const porId = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })
const recortes = [
  { nome: 'Completo', ids: usuarios.map(u => u.id).sort(porId), filtro: undefined as Set<string> | undefined },
  (() => {
    const ids = usuarios.filter(u => (totalPalpites.get(u.id) ?? 0) >= 10).map(u => u.id).sort(porId)
    return { nome: 'Núcleo ≥10', ids, filtro: new Set(ids) }
  })(),
]

const rodadasOrdenadas = ordenarRodadasPorData(encerrados)
const indiceRodada = new Map(rodadasOrdenadas.map((r, i) => [r, i]))
const jogoPorId = new Map(encerrados.map(j => [j.id, j]))

const milhar = (n: number) => n.toLocaleString('pt-BR')
const linhas: string[] = []
const out = (s = '') => { linhas.push(s); console.log(s) }

out('# Grafo de Confrontos: conectividade, ciclos (Johnson) e caminho mais longo')
out()
out(`Fonte: \`data/*.csv\` (exportação de produção de 2026-08-14). Gerado por \`analise/confrontos-conectividade.ts\` em ${new Date().toISOString().slice(0, 10)}.`)
out()
out(`- Grafo da API (base B de \`confrontos-ausencia.md\`): ${encerrados.length} jogos encerrados, com a regra da ausência. Os ids são pseudônimos.`)
out(`- Rodadas com jogo encerrado: ${rodadasOrdenadas.length}. Horários de jogo distintos: ${new Set(encerrados.map(j => j.dataHora.getTime())).size}.`)
out(`- Orçamentos: Johnson ${ORCAMENTO_JOHNSON_MS / 1000} s; caminho mais longo ${ORCAMENTO_CAMINHO_MS / 1000} s.`)
out()

for (const recorte of recortes) {
  const vertices = recorte.ids
  const arestas = arestasDeConfrontos(base, { idsPermitidos: recorte.filtro, considerarAusencia: true })
  const paresComAresta = arestas.length / (vertices.length * (vertices.length - 1) / 2)

  out(`## ${recorte.nome}: |V| = ${vertices.length}, |E| = ${milhar(arestas.length)}, densidade ${pct(densidade(vertices.length, arestas.length))}`)
  out()
  out(`Pares com saldo ≠ 0 (aresta em algum sentido): ${pct(paresComAresta)}. Com 100% o grafo seria um torneio.`)
  out()

  // ─── Conectividade
  const scc = componentesFortementeConexas(vertices, arestas)
  const triviais = scc.filter(c => c.length === 1).length
  const resumo = resumoConectividade(vertices, arestas)
  const kD = resumo.maior
  const cc = componentesConexasNaoDirigidas(vertices, arestas)
  const art = pontosDeArticulacao(vertices, arestas)
  const kU = conectividadeNaoDirigida(vertices, arestas)

  out('### Conectividade')
  out()
  out(`κ dirigido: calculado na maior componente fortemente conexa (${kD.tamanho} participantes), porque o grafo inteiro não é fortemente conexo (κ = 0 trivialmente). κ não dirigido: no grafo inteiro.`)
  out()
  out('| Métrica | Dirigido (padrão) | Não dirigido (comparação) |')
  out('|---|---|---|')
  out(`| Componentes | ${scc.length} fortemente conexas (maior: ${scc[0].length}; ${triviais} de 1 vértice) | ${cc.length} conexas (maior: ${cc[0].length}) |`)
  out(`| κ (conectividade por vértices) | ${kD.kappa} | ${kU.kappa} |`)
  out(`| Grau mínimo (limite superior de κ) | ${kD.grauMinimo} (menor grau de entrada ou saída) | ${kU.grauMinimo} |`)
  out(`| Corte mínimo | ${kD.corteMinimo.length ? kD.corteMinimo.join(', ') : '—'} | ${kU.corteMinimo.length ? kU.corteMinimo.join(', ') : '—'} |`)
  out(`| Par separado pelo corte | ${kD.par ? `${kD.par.de} deixa de alcançar ${kD.par.para}` : '—'} | ${kU.par ? `${kU.par.de} e ${kU.par.para}` : '—'} |`)
  out(`| Pontos de articulação | (não se aplica) | ${art.length ? art.join(', ') : 'nenhum'} |`)
  out(`| Tempo | ${kD.tempoMs} ms | ${kU.tempoMs} ms |`)
  out()
  const lista = (xs: string[]) => xs.length === 0 ? 'ninguém' : xs.length > 25 ? `${xs.length} participantes` : xs.sort(porId).join(', ')
  out(`Fora da maior componente: **acima** (vencem o grupo principal no saldo, sem cadeia de volta): ${lista(resumo.acima)}. **Abaixo**: ${lista(resumo.abaixo)}. **Sem relação**: ${lista(resumo.separados)}.`)
  out()
  const pontosPor = new Map<string, number>()
  for (const p of palpites) pontosPor.set(p.usuarioId, (pontosPor.get(p.usuarioId) ?? 0) + p.pontos)
  const rankingPontos = [...vertices].sort((a, b) => (pontosPor.get(b) ?? 0) - (pontosPor.get(a) ?? 0))
  const posicao = (id: string) => rankingPontos.indexOf(id) + 1
  out(`Posição no ranking de pontos (dentro do recorte): acima → ${resumo.acima.map(posicao).sort((a, b) => a - b).join(', ') || '—'}; abaixo → ${resumo.abaixo.length > 40 ? `${resumo.abaixo.length} participantes, mediana ${resumo.abaixo.map(posicao).sort((a, b) => a - b)[Math.floor(resumo.abaixo.length / 2)]}` : resumo.abaixo.map(posicao).sort((a, b) => a - b).join(', ') || '—'}.`)
  out()

  // ─── Ciclos (Johnson)
  out('### Ciclos elementares (Johnson), ≥ 4 participantes')
  out()
  const j = ciclosJohnson(vertices, arestas, { tamanhoMinimo: 4, orcamentoMs: ORCAMENTO_JOHNSON_MS })
  const tamanhos = Object.keys(j.contagemPorTamanho).map(Number).sort((a, b) => a - b)
  out(`- Ciclos enumerados: ${milhar(j.total)} em ${(j.tempoMs / 1000).toFixed(1)} s. Completou: **${j.completou ? 'sim' : 'não'}**.`)
  out(`- Maior ciclo achado: ${j.maiorCiclo.length} participantes.`)
  out(`- Por tamanho: ${tamanhos.slice(0, 12).map(k => `${k}: ${milhar(j.contagemPorTamanho[k])}`).join('; ')}${tamanhos.length > 12 ? '; …' : ''}.`)
  out()

  // ─── Caminho mais longo
  out('### Caminho mais longo (sem tempo)')
  out()
  const antigo = caminhoMaisLongo(vertices, arestas, ORCAMENTO_CAMINHO_MS)
  const novo = caminhoMaisLongoComLimite(vertices, arestas, ORCAMENTO_CAMINHO_MS)
  out('| Algoritmo | Tamanho (participantes) | Limite superior (PD no grafo condensado) | Ótimo provado | Tempo |')
  out('|---|---|---|---|---|')
  out(`| Busca atual (backtracking, ordem por id) | ${antigo.caminhoIds.length} | — | ${antigo.completou ? 'sim' : 'não'} | ${(antigo.tempoMs / 1000).toFixed(1)} s |`)
  out(`| Inserção + backtracking, com limite superior | ${novo.caminhoIds.length} | ${novo.limiteSuperior} | ${novo.otimoProvado ? '**sim**' : 'não'} | ${novo.tempoMs} ms |`)
  out()

  // ─── Caminho temporal (PD)
  out('### Caminho temporal mais longo (programação dinâmica)')
  out()
  const brutos = confrontosBrutos(base, { idsPermitidos: recorte.filtro, considerarAusencia: true })
  const criterios = [
    { nome: 'por jogo (horário de início)', instante: (jogoId: string) => jogoPorId.get(jogoId)!.dataHora.getTime() },
    { nome: 'por rodada', instante: (jogoId: string) => indiceRodada.get(jogoPorId.get(jogoId)!.rodada)! },
  ]
  out('| Critério de tempo | Elos | Máximo possível | Saturou | Participantes distintos na corrente |')
  out('|---|---|---|---|---|')
  for (const c of criterios) {
    const r = caminhoTemporalMaisLongo(brutos.map(b => ({ vencedorId: b.vencedorId, perdedorId: b.perdedorId, instante: c.instante(b.jogoId) })))
    const porPart = Object.values(r.maiorCorrentePorParticipante)
    const noMax = porPart.filter(x => x >= r.maximoPossivel - 1).length
    out(`| ${c.nome} | ${r.elos} | ${r.maximoPossivel} | ${r.saturou ? '**sim**' : 'não'} | ${r.participantesDistintos} (terminam a ≤ 1 elo do máximo: ${noMax} de ${porPart.length}) |`)
  }
  out()

  // ─── Evolução por rodada (acumulada)
  out('### Evolução por rodada (grafo acumulado, dirigido)')
  out()
  out('| Até a rodada | \\|E\\| | Componentes f. conexas | Maior | κ da maior | Corte mínimo | Acima / abaixo |')
  out('|---|---|---|---|---|---|---|')
  for (let i = 0; i < rodadasOrdenadas.length; i++) {
    const ate = rodadasOrdenadas.slice(0, i + 1)
    const a = arestasDeConfrontos(base, { rodadas: ate, idsPermitidos: recorte.filtro, considerarAusencia: true })
    // Vértices: só quem já existia (cadastrado) até a rodada aparece com aresta; usamos
    // os que têm alguma aresta, senão isolados (ainda não cadastrados) zeram κ.
    const comAresta = vertices.filter(v => a.some(x => x.vencedorId === v || x.perdedorId === v))
    const r = resumoConectividade(comAresta, a)
    const k = r.maior
    const corte = k.corteMinimo.length > 6 ? `${k.corteMinimo.length} participantes` : k.corteMinimo.join(', ') || '—'
    out(`| ${rodadasOrdenadas[i]} | ${milhar(a.length)} | ${r.componentes.length} | ${k.tamanho} | ${k.kappa} | ${corte} | ${r.acima.length} / ${r.abaixo.length} |`)
  }
  out()
}

const saida = path.join(path.dirname(new URL(import.meta.url).pathname), 'resultados')
mkdirSync(saida, { recursive: true })
writeFileSync(path.join(saida, 'confrontos-conectividade.md'), linhas.join('\n') + '\n')
