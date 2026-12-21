import type { ConfrontoAgregado } from './grafo-confrontos.algoritmos.js'

// Algoritmos de conectividade, ciclos e caminhos do Grafo de Confrontos (pedido da
// orientadora em 26/11/2026: trocar a contagem de ciclos por conectividade e testar
// programação dinâmica no caminho mais longo). Funções puras, sem Prisma.
//
// Convenção: aresta { vencedorId: A, perdedorId: B } = "A venceu B no saldo", A → B.
// Tudo é calculado no grafo DIRIGIDO (decisão de 03/12/2026). As versões não
// dirigidas (articulação, κ não dirigido) existem só para comparação na reunião.

// ════════════════════════════════════════════════════════════════════════════
// Representação compacta: vértices viram índices 0..n-1
// ════════════════════════════════════════════════════════════════════════════

export interface GrafoIndexado {
  ids: string[]
  indice: Map<string, number>
  saida: number[][]
  entrada: number[][]
  /** adj[u] contém v se existe u → v */
  adj: Set<number>[]
}

export function indexarGrafo(vertices: string[], arestas: ConfrontoAgregado[]): GrafoIndexado {
  const ids = [...vertices]
  const indice = new Map(ids.map((id, i) => [id, i]))
  const n = ids.length
  const saida: number[][] = Array.from({ length: n }, () => [])
  const entrada: number[][] = Array.from({ length: n }, () => [])
  const adj: Set<number>[] = Array.from({ length: n }, () => new Set())
  for (const { vencedorId, perdedorId } of arestas) {
    const u = indice.get(vencedorId)
    const v = indice.get(perdedorId)
    if (u === undefined || v === undefined || u === v || adj[u].has(v)) continue
    saida[u].push(v)
    entrada[v].push(u)
    adj[u].add(v)
  }
  return { ids, indice, saida, entrada, adj }
}

// ════════════════════════════════════════════════════════════════════════════
// COMPONENTES FORTEMENTE CONEXAS — Tarjan (iterativo), O(|V| + |E|)
//
// Dois participantes estão na mesma componente quando cada um alcança o outro por
// uma cadeia de vitórias. Devolve as componentes em ordem topológica reversa
// (a primeira não tem arestas saindo para outra componente), como o Tarjan produz.
// ════════════════════════════════════════════════════════════════════════════

export function componentesFortementeConexasIdx(saida: number[][]): number[][] {
  const n = saida.length
  const indiceDfs = new Array<number>(n).fill(-1)
  const lowlink = new Array<number>(n).fill(0)
  const naPilha = new Array<boolean>(n).fill(false)
  const pilha: number[] = []
  const componentes: number[][] = []
  let contador = 0

  for (let raiz = 0; raiz < n; raiz++) {
    if (indiceDfs[raiz] !== -1) continue
    // Pilha de chamadas explícita: [vértice, próximo vizinho a visitar]
    const chamadas: [number, number][] = [[raiz, 0]]
    indiceDfs[raiz] = lowlink[raiz] = contador++
    pilha.push(raiz)
    naPilha[raiz] = true

    while (chamadas.length > 0) {
      const topo = chamadas[chamadas.length - 1]
      const v = topo[0]
      if (topo[1] < saida[v].length) {
        const w = saida[v][topo[1]++]
        if (indiceDfs[w] === -1) {
          indiceDfs[w] = lowlink[w] = contador++
          pilha.push(w)
          naPilha[w] = true
          chamadas.push([w, 0])
        } else if (naPilha[w]) {
          lowlink[v] = Math.min(lowlink[v], indiceDfs[w])
        }
        continue
      }
      chamadas.pop()
      if (chamadas.length > 0) {
        const pai = chamadas[chamadas.length - 1][0]
        lowlink[pai] = Math.min(lowlink[pai], lowlink[v])
      }
      if (lowlink[v] === indiceDfs[v]) {
        const componente: number[] = []
        let w: number
        do {
          w = pilha.pop()!
          naPilha[w] = false
          componente.push(w)
        } while (w !== v)
        componentes.push(componente)
      }
    }
  }
  return componentes
}

export function componentesFortementeConexas(
  vertices: string[],
  arestas: ConfrontoAgregado[]
): string[][] {
  const g = indexarGrafo(vertices, arestas)
  return componentesFortementeConexasIdx(g.saida)
    .map(c => c.map(i => g.ids[i]).sort())
    .sort((a, b) => b.length - a.length || a[0].localeCompare(b[0]))
}

// ════════════════════════════════════════════════════════════════════════════
// FLUXO MÁXIMO com capacidades unitárias nos vértices (Edmonds-Karp)
//
// Teorema de Menger (versão dirigida, por vértices): o número máximo de caminhos
// s → t internamente disjuntos em vértices é igual ao menor conjunto de vértices
// cuja remoção elimina todo caminho s → t (s e t não adjacentes, s ↛ t).
// Cada vértice v vira v_in → v_out com capacidade 1; cada aresta u → v vira
// u_out → v_in com capacidade "infinita".
// ════════════════════════════════════════════════════════════════════════════

interface RedeFluxo {
  /** destino, capacidade residual e índice da aresta reversa, por nó */
  para: number[][]
  cap: number[][]
  rev: number[][]
}

function novaRede(nos: number): RedeFluxo {
  return {
    para: Array.from({ length: nos }, () => []),
    cap: Array.from({ length: nos }, () => []),
    rev: Array.from({ length: nos }, () => []),
  }
}

function adicionarArco(r: RedeFluxo, u: number, v: number, c: number) {
  r.rev[u].push(r.para[v].length)
  r.rev[v].push(r.para[u].length)
  r.para[u].push(v); r.cap[u].push(c)
  r.para[v].push(u); r.cap[v].push(0)
}

const INFINITO = 1 << 30

/**
 * Rede de separação por vértices: nó 2v = v_in, 2v+1 = v_out.
 * Construída uma vez por grafo e copiada (só as capacidades) a cada par s, t.
 */
function redeDeVertices(saida: number[][]): RedeFluxo {
  const n = saida.length
  const r = novaRede(2 * n)
  for (let v = 0; v < n; v++) adicionarArco(r, 2 * v, 2 * v + 1, 1)
  for (let u = 0; u < n; u++) for (const v of saida[u]) adicionarArco(r, 2 * u + 1, 2 * v, INFINITO)
  return r
}

/**
 * κ(s, t): número máximo de caminhos s → t internamente disjuntos em vértices,
 * limitado a `limite` (para cedo: só interessa saber se é menor que o melhor até agora).
 * Devolve também o corte mínimo (os vértices separadores), quando o fluxo < limite.
 */
function separacaoMinima(
  base: RedeFluxo,
  s: number,
  t: number,
  limite: number
): { valor: number; corte: number[] | null } {
  const cap = base.cap.map(linha => linha.slice())
  const { para, rev } = base
  const nos = para.length
  const origem = 2 * s + 1 // s_out
  const destino = 2 * t     // t_in
  let fluxo = 0

  const anterior = new Array<number>(nos)
  const arcoAnterior = new Array<number>(nos)
  while (fluxo < limite) {
    anterior.fill(-1)
    anterior[origem] = origem
    const fila = [origem]
    for (let i = 0; i < fila.length && anterior[destino] === -1; i++) {
      const u = fila[i]
      for (let k = 0; k < para[u].length; k++) {
        const v = para[u][k]
        if (cap[u][k] > 0 && anterior[v] === -1) {
          anterior[v] = u
          arcoAnterior[v] = k
          fila.push(v)
        }
      }
    }
    if (anterior[destino] === -1) {
      // Sem caminho aumentante: o corte são os vértices v com v_in alcançável e v_out não.
      const alcancavel = new Set(fila)
      const corte: number[] = []
      for (let v = 0; v < nos / 2; v++) {
        if (alcancavel.has(2 * v) && !alcancavel.has(2 * v + 1)) corte.push(v)
      }
      return { valor: fluxo, corte }
    }
    // Capacidades dos vértices são 1, então cada caminho aumenta o fluxo em 1.
    for (let v = destino; v !== origem; v = anterior[v]) {
      const u = anterior[v]
      const k = arcoAnterior[v]
      cap[u][k] -= 1
      cap[v][rev[u][k]] += 1
    }
    fluxo++
  }
  return { valor: fluxo, corte: null }
}

export interface ResultadoConectividade {
  /** κ(D): menor número de participantes cuja saída deixa o grafo NÃO fortemente conexo */
  kappa: number
  /** Um corte mínimo (ids). Vazio quando κ = 0 (o grafo já não é fortemente conexo). */
  corteMinimo: string[]
  /** Par (s, t) separado pelo corte: depois da remoção, s deixa de alcançar t. */
  par: { de: string; para: string } | null
  /** Menor grau de entrada/saída: limite superior trivial de κ. */
  grauMinimo: number
  fortementeConexo: boolean
  tempoMs: number
}

/**
 * Conectividade por vértices de um grafo dirigido, κ(D).
 *
 * Algoritmo de Even (1975): se S é um corte mínimo, D − S tem um par (a, b) sem
 * caminho a → b. Entre quaisquer κ+1 vértices, algum v está fora de S; então v está
 * do lado de a (e κ(v, b) ≤ |S|) ou do lado de b (e κ(a, v) ≤ |S|). Basta testar
 * v_1, v_2, … enquanto i ≤ melhor κ encontrado, contra todos os não adjacentes,
 * nos dois sentidos. Custo: O(κ · |V|) fluxos máximos, cada um com até κ+1 BFS.
 *
 * Convenção: num grafo dirigido completo (todo par u → v existe) κ = |V| − 1. Aqui
 * nunca acontece, porque cada par tem no máximo uma aresta (a do saldo).
 */
export function conectividadeDeVertices(
  vertices: string[],
  arestas: ConfrontoAgregado[]
): ResultadoConectividade {
  const inicio = Date.now()
  const g = indexarGrafo(vertices, arestas)
  const n = g.ids.length
  const grauMinimo = n === 0 ? 0 : Math.min(...g.saida.map(s => s.length), ...g.entrada.map(e => e.length))
  const vazio = (kappa: number, fortementeConexo: boolean): ResultadoConectividade => ({
    kappa, corteMinimo: [], par: null, grauMinimo, fortementeConexo, tempoMs: Date.now() - inicio,
  })

  if (n <= 1) return vazio(0, n === 1)
  const componentes = componentesFortementeConexasIdx(g.saida)
  if (componentes.length > 1) return vazio(0, false)

  let melhor = Math.min(grauMinimo, n - 1)
  let melhorCorte: number[] = []
  let melhorPar: [number, number] | null = null
  const rede = redeDeVertices(g.saida)

  // Ordem dos candidatos v_i: por grau total crescente. Qualquer ordem é correta;
  // começar pelos de grau baixo tende a achar cedo um corte pequeno.
  const ordem = [...Array(n).keys()].sort(
    (a, b) => g.saida[a].length + g.entrada[a].length - (g.saida[b].length + g.entrada[b].length) || a - b
  )

  for (let i = 0; i < n && i <= melhor; i++) {
    const v = ordem[i]
    for (let w = 0; w < n; w++) {
      if (w === v) continue
      if (!g.adj[v].has(w)) {
        const r = separacaoMinima(rede, v, w, melhor)
        if (r.valor < melhor || (melhorPar === null && r.corte)) {
          melhor = r.valor; melhorCorte = r.corte ?? []; melhorPar = [v, w]
        }
      }
      if (!g.adj[w].has(v)) {
        const r = separacaoMinima(rede, w, v, melhor)
        if (r.valor < melhor || (melhorPar === null && r.corte)) {
          melhor = r.valor; melhorCorte = r.corte ?? []; melhorPar = [w, v]
        }
      }
    }
  }

  // Se nenhum fluxo ficou abaixo do grau mínimo, o corte é a vizinhança do vértice de
  // grau mínimo (ela separa esse vértice dos demais).
  if (melhorPar === null) {
    const v = ordem.reduce((a, b) =>
      Math.min(g.saida[a].length, g.entrada[a].length) <= Math.min(g.saida[b].length, g.entrada[b].length) ? a : b)
    const usaSaida = g.saida[v].length <= g.entrada[v].length
    melhorCorte = usaSaida ? [...g.saida[v]] : [...g.entrada[v]]
    const fora = [...Array(n).keys()].find(w => w !== v && !melhorCorte.includes(w))
    melhorPar = fora === undefined ? null : usaSaida ? [v, fora] : [fora, v]
  }

  return {
    kappa: melhor,
    corteMinimo: melhorCorte.map(i => g.ids[i]).sort(),
    par: melhorPar ? { de: g.ids[melhorPar[0]], para: g.ids[melhorPar[1]] } : null,
    grauMinimo,
    fortementeConexo: true,
    tempoMs: Date.now() - inicio,
  }
}

export interface ResumoConectividade {
  componentes: string[][]
  /** κ da maior componente fortemente conexa (o grafo inteiro quase nunca é fortemente conexo) */
  maior: ResultadoConectividade & { tamanho: number }
  /**
   * Quem está fora da maior componente, separado pelo grafo condensado:
   * acima = alcança a maior componente mas não é alcançado por ela (vence o grupo
   * principal no saldo sem ser vencido de volta por nenhuma cadeia);
   * abaixo = é alcançado, mas não alcança; separados = nem um nem outro.
   */
  acima: string[]
  abaixo: string[]
  separados: string[]
}

export function resumoConectividade(vertices: string[], arestas: ConfrontoAgregado[]): ResumoConectividade {
  const g = indexarGrafo(vertices, arestas)
  const comps = componentesFortementeConexasIdx(g.saida)
  if (comps.length === 0) {
    return {
      componentes: [], acima: [], abaixo: [], separados: [],
      maior: { ...conectividadeDeVertices([], []), tamanho: 0 },
    }
  }
  const maiorIdx = comps.reduce((m, c, i) => (c.length > comps[m].length ? i : m), 0)
  const naMaior = new Set(comps[maiorIdx])

  const alcanca = (inicio: number[], viz: number[][]) => {
    const vis = new Set(inicio)
    const fila = [...inicio]
    while (fila.length) for (const w of viz[fila.pop()!]) if (!vis.has(w)) { vis.add(w); fila.push(w) }
    return vis
  }
  const alcancadosPelaMaior = alcanca(comps[maiorIdx], g.saida)
  const alcancamAMaior = alcanca(comps[maiorIdx], g.entrada)

  const acima: string[] = []
  const abaixo: string[] = []
  const separados: string[] = []
  for (let v = 0; v < g.ids.length; v++) {
    if (naMaior.has(v)) continue
    if (alcancamAMaior.has(v)) acima.push(g.ids[v])
    else if (alcancadosPelaMaior.has(v)) abaixo.push(g.ids[v])
    else separados.push(g.ids[v])
  }

  const idsMaior = comps[maiorIdx].map(i => g.ids[i])
  const subArestas = arestas.filter(a => naMaior.has(g.indice.get(a.vencedorId)!) && naMaior.has(g.indice.get(a.perdedorId)!))
  return {
    componentes: comps.map(c => c.map(i => g.ids[i]).sort()).sort((a, b) => b.length - a.length || a[0].localeCompare(b[0])),
    maior: { ...conectividadeDeVertices(idsMaior, subArestas), tamanho: idsMaior.length },
    acima: acima.sort(),
    abaixo: abaixo.sort(),
    separados: separados.sort(),
  }
}

// ════════════════════════════════════════════════════════════════════════════
// VERSÕES NÃO DIRIGIDAS — só para comparação (decisão de 03/12/2026: o padrão é
// dirigido). Ignoram o sentido da vitória: "A e B têm saldo diferente de zero".
// ════════════════════════════════════════════════════════════════════════════

function versaoNaoDirigida(vertices: string[], arestas: ConfrontoAgregado[]): ConfrontoAgregado[] {
  const ida = arestas.map(a => ({ ...a }))
  const volta = arestas.map(a => ({ vencedorId: a.perdedorId, perdedorId: a.vencedorId, peso: a.peso }))
  void vertices
  return ida.concat(volta)
}

/** Componentes conexas do grafo subjacente não dirigido. */
export function componentesConexasNaoDirigidas(vertices: string[], arestas: ConfrontoAgregado[]): string[][] {
  return componentesFortementeConexas(vertices, versaoNaoDirigida(vertices, arestas))
}

/**
 * κ do grafo não dirigido subjacente. Usa o mesmo fluxo com as arestas nos dois
 * sentidos (num grafo simétrico, separar s de t num sentido separa nos dois).
 */
export function conectividadeNaoDirigida(vertices: string[], arestas: ConfrontoAgregado[]): ResultadoConectividade {
  return conectividadeDeVertices(vertices, versaoNaoDirigida(vertices, arestas))
}

/**
 * Pontos de articulação do grafo não dirigido (Hopcroft-Tarjan), O(|V| + |E|).
 * Um ponto de articulação é alguém cuja saída desconecta o grafo. Se não há
 * nenhum (e o grafo é conexo com ≥ 3 vértices), o grafo é 2-conexo.
 */
export function pontosDeArticulacao(vertices: string[], arestas: ConfrontoAgregado[]): string[] {
  const g = indexarGrafo(vertices, versaoNaoDirigida(vertices, arestas))
  const n = g.ids.length
  const desc = new Array<number>(n).fill(-1)
  const low = new Array<number>(n).fill(0)
  const articulacao = new Set<number>()
  let tempo = 0

  for (let raiz = 0; raiz < n; raiz++) {
    if (desc[raiz] !== -1) continue
    desc[raiz] = low[raiz] = tempo++
    let filhosRaiz = 0
    const chamadas: [number, number, number][] = [[raiz, -1, 0]] // vértice, pai, próximo vizinho
    while (chamadas.length > 0) {
      const topo = chamadas[chamadas.length - 1]
      const [v, pai] = topo
      if (topo[2] < g.saida[v].length) {
        const w = g.saida[v][topo[2]++]
        if (desc[w] === -1) {
          desc[w] = low[w] = tempo++
          if (v === raiz) filhosRaiz++
          chamadas.push([w, v, 0])
        } else if (w !== pai) {
          low[v] = Math.min(low[v], desc[w])
        }
        continue
      }
      chamadas.pop()
      if (pai !== -1) {
        low[pai] = Math.min(low[pai], low[v])
        if (pai !== raiz && low[v] >= desc[pai]) articulacao.add(pai)
      }
    }
    if (filhosRaiz > 1) articulacao.add(raiz)
  }
  return [...articulacao].map(i => g.ids[i]).sort()
}

// ════════════════════════════════════════════════════════════════════════════
// CICLOS ELEMENTARES — algoritmo de Johnson (1975), com orçamento
//
// Enumera todos os ciclos simples, um a um, em O((|V| + |E|)(C + 1)), sendo C o
// número de ciclos. Em grafo denso, C cresce de forma exponencial, então a
// enumeração completa é inviável no núcleo: por isso há orçamento de tempo e
// limite de ciclos, e o resultado diz se completou. Ciclos são contados por
// tamanho, a partir de `tamanhoMinimo` (a orientadora descartou os triângulos).
// ════════════════════════════════════════════════════════════════════════════

export interface ResultadoJohnson {
  /** contagem[k] = número de ciclos com k participantes (k ≥ tamanhoMinimo) */
  contagemPorTamanho: Record<number, number>
  total: number
  maiorCiclo: string[]
  completou: boolean
  tempoMs: number
}

export function ciclosJohnson(
  vertices: string[],
  arestas: ConfrontoAgregado[],
  opcoes: { tamanhoMinimo?: number; orcamentoMs?: number; maxCiclos?: number } = {}
): ResultadoJohnson {
  const tamanhoMinimo = opcoes.tamanhoMinimo ?? 3
  const orcamentoMs = opcoes.orcamentoMs ?? 10_000
  const maxCiclos = opcoes.maxCiclos ?? Number.MAX_SAFE_INTEGER
  const inicio = Date.now()
  const g = indexarGrafo(vertices, arestas)
  const n = g.ids.length

  const contagem: Record<number, number> = {}
  let total = 0
  let maior: number[] = []
  let interrompido = false
  let passos = 0

  const bloqueado = new Array<boolean>(n).fill(false)
  const B: Set<number>[] = Array.from({ length: n }, () => new Set())
  const pilha: number[] = []

  function desbloquear(u: number) {
    const fila = [u]
    while (fila.length > 0) {
      const x = fila.pop()!
      if (!bloqueado[x]) continue
      bloqueado[x] = false
      for (const w of B[x]) fila.push(w)
      B[x].clear()
    }
  }

  // Johnson processa s = 0, 1, …, sempre no subgrafo induzido por {s, …, n-1},
  // restrito à componente fortemente conexa que contém s.
  for (let s = 0; s < n && !interrompido; s++) {
    const subSaida = g.saida.map((viz, u) => (u < s ? [] : viz.filter(w => w >= s)))
    const comps = componentesFortementeConexasIdx(subSaida)
    const comp = comps.find(c => c.includes(s))
    if (!comp || comp.length < 2) continue
    const naComp = new Set(comp)
    const saida = (u: number) => subSaida[u].filter(w => naComp.has(w))
    const viz = new Map<number, number[]>(comp.map(u => [u, saida(u)]))
    for (const u of comp) { bloqueado[u] = false; B[u].clear() }

    // circuito(v) recursivo, mas com pilha explícita para não estourar com |V| grande.
    // Cada quadro: vértice, índice do próximo vizinho, achou ciclo por algum ramo.
    const quadros: { v: number; k: number; achou: boolean }[] = [{ v: s, k: 0, achou: false }]
    pilha.push(s)
    bloqueado[s] = true

    while (quadros.length > 0) {
      if ((++passos & 0x3ff) === 0 && Date.now() - inicio > orcamentoMs) { interrompido = true; break }
      const q = quadros[quadros.length - 1]
      const vizinhos = viz.get(q.v)!
      if (q.k < vizinhos.length) {
        const w = vizinhos[q.k++]
        if (w === s) {
          q.achou = true
          const tam = pilha.length
          if (tam >= tamanhoMinimo) {
            contagem[tam] = (contagem[tam] ?? 0) + 1
            total++
            if (tam > maior.length) maior = [...pilha]
            if (total >= maxCiclos) { interrompido = true; break }
          }
        } else if (!bloqueado[w]) {
          pilha.push(w)
          bloqueado[w] = true
          quadros.push({ v: w, k: 0, achou: false })
        }
        continue
      }
      // Fim de circuito(v)
      quadros.pop()
      if (q.achou) desbloquear(q.v)
      else for (const w of vizinhos) B[w].add(q.v)
      pilha.pop()
      if (quadros.length > 0 && q.achou) quadros[quadros.length - 1].achou = true
    }
    pilha.length = 0
  }

  return {
    contagemPorTamanho: contagem,
    total,
    maiorCiclo: maior.map(i => g.ids[i]),
    completou: !interrompido,
    tempoMs: Date.now() - inicio,
  }
}

// ════════════════════════════════════════════════════════════════════════════
// CAMINHO MAIS LONGO COM LIMITE SUPERIOR
//
// O caminho simples mais longo é NP-difícil em grafo com ciclos. Em vez de só
// devolver o melhor achado, calculamos também um limite superior por programação
// dinâmica: um caminho simples atravessa as componentes fortemente conexas em
// ordem topológica do grafo condensado (que é um DAG) e usa, em cada uma, no
// máximo todos os seus vértices. Logo:
//
//   L(C) = |C| + max{ L(C') : existe aresta de C para C' }     (PD no DAG)
//   limite superior = max_C L(C)
//
// Busca em duas fases, e para assim que o caminho atinge o limite (aí ele é ótimo
// provado, mesmo sem esgotar a busca):
//   1. Inserção (Rédei, 1934): todo torneio tem caminho hamiltoniano, construído
//      inserindo cada vértice v entre p_i e p_{i+1} com p_i → v → p_{i+1}. O núcleo
//      é quase um torneio (quase todo par tem aresta), então a inserção, com ordens
//      aleatórias reprodutíveis, tende a achar caminhos perto do limite.
//   2. Backtracking exaustivo (o mesmo da busca original), no tempo que sobrar.
//      Em grafo pequeno ele esgota e prova o ótimo.
// ════════════════════════════════════════════════════════════════════════════

export interface ResultadoCaminhoComLimite {
  caminhoIds: string[]
  /** limite superior (em vértices) pela PD no grafo condensado */
  limiteSuperior: number
  /** true se o caminho tem o tamanho do limite ou se o backtracking se esgotou */
  otimoProvado: boolean
  tempoMs: number
}

export function limiteSuperiorCaminho(g: GrafoIndexado): { limite: number; comps: number[][]; compDe: number[] } {
  const comps = componentesFortementeConexasIdx(g.saida) // topológica reversa
  const compDe = new Array<number>(g.ids.length)
  comps.forEach((c, i) => c.forEach(v => { compDe[v] = i }))
  const L = new Array<number>(comps.length).fill(0)
  // Na ordem do Tarjan, as componentes de destino aparecem antes: dá para fazer a PD direto.
  for (let i = 0; i < comps.length; i++) {
    let melhorSucessor = 0
    for (const v of comps[i]) for (const w of g.saida[v]) {
      const j = compDe[w]
      if (j !== i) melhorSucessor = Math.max(melhorSucessor, L[j])
    }
    L[i] = comps[i].length + melhorSucessor
  }
  return { limite: L.length ? Math.max(...L) : 0, comps, compDe }
}

/** Gerador pseudoaleatório com semente (mulberry32): resultados reprodutíveis. */
function aleatorio(semente: number) {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Uma rodada de inserção numa ordem dada. Vértices que não cabem ficam de fora. */
function caminhoPorInsercao(g: GrafoIndexado, ordem: number[]): number[] {
  const caminho: number[] = []
  let pendentes = ordem
  let progrediu = true
  while (progrediu && pendentes.length > 0) {
    progrediu = false
    const restantes: number[] = []
    for (const v of pendentes) {
      if (caminho.length === 0) { caminho.push(v); progrediu = true; continue }
      if (g.adj[v].has(caminho[0])) { caminho.unshift(v); progrediu = true; continue }
      if (g.adj[caminho[caminho.length - 1]].has(v)) { caminho.push(v); progrediu = true; continue }
      let inseriu = false
      for (let i = 0; i + 1 < caminho.length; i++) {
        if (g.adj[caminho[i]].has(v) && g.adj[v].has(caminho[i + 1])) {
          caminho.splice(i + 1, 0, v)
          inseriu = true
          break
        }
      }
      if (inseriu) progrediu = true
      else restantes.push(v)
    }
    pendentes = restantes
  }
  return caminho
}

const MAX_REINICIOS = 2_000

export function caminhoMaisLongoComLimite(
  vertices: string[],
  arestas: ConfrontoAgregado[],
  orcamentoMs = 10_000,
  semente = 2026
): ResultadoCaminhoComLimite {
  const inicio = Date.now()
  const g = indexarGrafo(vertices, arestas)
  const n = g.ids.length
  const { limite } = limiteSuperiorCaminho(g)
  const resultado = (melhor: number[], provado: boolean): ResultadoCaminhoComLimite => ({
    caminhoIds: melhor.map(i => g.ids[i]),
    limiteSuperior: limite,
    otimoProvado: provado || melhor.length >= limite,
    tempoMs: Date.now() - inicio,
  })
  // Sem arestas não há caminho (convenção do caminhoMaisLongo original).
  if (g.saida.every(s => s.length === 0)) return { ...resultado([], true), limiteSuperior: 0 }

  // Fase 1: inserção com ordens aleatórias, até MAX_REINICIOS ou metade do orçamento.
  const rand = aleatorio(semente)
  let melhor: number[] = []
  const ordem = [...Array(n).keys()]
  for (let r = 0; r < MAX_REINICIOS && Date.now() - inicio < orcamentoMs / 2 && melhor.length < limite; r++) {
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [ordem[i], ordem[j]] = [ordem[j], ordem[i]]
    }
    const c = caminhoPorInsercao(g, ordem)
    if (c.length > melhor.length) melhor = c
  }
  if (melhor.length >= limite) return resultado(melhor, true)

  // Fase 2: backtracking exaustivo no tempo restante.
  const visitado = new Array<boolean>(n).fill(false)
  const caminho: number[] = []
  let estourou = false
  let passos = 0
  for (let s = 0; s < n && !estourou && melhor.length < limite; s++) {
    if (g.saida[s].length === 0) continue
    visitado[s] = true
    caminho.push(s)
    if (caminho.length > melhor.length) melhor = [...caminho]
    const quadros: { v: number; k: number }[] = [{ v: s, k: 0 }]
    while (quadros.length > 0) {
      if ((++passos & 0x3ff) === 0 && Date.now() - inicio > orcamentoMs) { estourou = true; break }
      const q = quadros[quadros.length - 1]
      if (q.k < g.saida[q.v].length) {
        const w = g.saida[q.v][q.k++]
        if (visitado[w]) continue
        visitado[w] = true
        caminho.push(w)
        if (caminho.length > melhor.length) {
          melhor = [...caminho]
          if (melhor.length >= limite) break
        }
        quadros.push({ v: w, k: 0 })
        continue
      }
      quadros.pop()
      visitado[caminho.pop()!] = false
    }
    for (const v of caminho) visitado[v] = false
    caminho.length = 0
  }
  return resultado(melhor, !estourou)
}

// ════════════════════════════════════════════════════════════════════════════
// CAMINHO TEMPORAL MAIS LONGO — programação dinâmica, O(confrontos)
//
// "A venceu B num jogo, depois B venceu C num jogo POSTERIOR, …". Cada elo usa um
// confronto bruto (um jogo), não o saldo agregado. Como o tempo só avança, o grafo
// (participante, instante) é um DAG e a PD é exata:
//
//   fim[v] = maior número de elos de uma corrente que termina em v
//   para cada instante t, em ordem: para cada confronto u → w em t,
//       candidato = fim_antes_de_t[u] + 1  →  fim[w] = max(fim[w], candidato)
//
// Os confrontos do mesmo instante (jogos simultâneos, ou a mesma rodada se o
// critério for "rodada") não se encadeiam entre si: o tempo precisa avançar.
// Participantes PODEM se repetir na corrente (é um passeio temporal). Exigir que
// não se repitam torna o problema NP-difícil de novo.
//
// Atenção: o comprimento é limitado pelo número de instantes. Se a corrente
// atingir esse máximo, a métrica saturou e não diferencia nada.
// ════════════════════════════════════════════════════════════════════════════

export interface ConfrontoTemporal {
  vencedorId: string
  perdedorId: string
  /** chave de ordenação do instante (ex.: timestamp do jogo ou índice da rodada) */
  instante: number
}

export interface ResultadoCaminhoTemporal {
  /** corrente de participantes: cada um venceu o seguinte, em instantes crescentes */
  caminhoIds: string[]
  instantes: number[]
  /** elos = caminhoIds.length - 1 */
  elos: number
  /** número de instantes distintos com confrontos: o máximo possível de elos */
  maximoPossivel: number
  saturou: boolean
  participantesDistintos: number
  /** maior corrente que termina em cada participante (só os que têm ≥ 1 elo) */
  maiorCorrentePorParticipante: Record<string, number>
}

export function caminhoTemporalMaisLongo(confrontos: ConfrontoTemporal[]): ResultadoCaminhoTemporal {
  const ordenados = [...confrontos].sort((a, b) => a.instante - b.instante)
  const fim = new Map<string, number>()
  // Para reconstruir: de onde veio o melhor valor de fim[v] (nó da corrente)
  interface No { id: string; instante: number; anterior: No | null }
  const noFim = new Map<string, No>()
  let melhor: { elos: number; no: No | null } = { elos: 0, no: null }
  const instantes = new Set<number>()

  for (let i = 0; i < ordenados.length;) {
    const t = ordenados[i].instante
    instantes.add(t)
    const atualizacoes: { w: string; valor: number; no: No }[] = []
    for (; i < ordenados.length && ordenados[i].instante === t; i++) {
      const { vencedorId: u, perdedorId: w } = ordenados[i]
      const valor = (fim.get(u) ?? 0) + 1
      const anterior = noFim.get(u) ?? { id: u, instante: -Infinity, anterior: null }
      atualizacoes.push({ w, valor, no: { id: w, instante: t, anterior } })
    }
    // Aplica só depois de ler todos os confrontos do instante.
    for (const { w, valor, no } of atualizacoes) {
      if (valor > (fim.get(w) ?? 0)) {
        fim.set(w, valor)
        noFim.set(w, no)
        if (valor > melhor.elos) melhor = { elos: valor, no }
      }
    }
  }

  const caminho: string[] = []
  const tempos: number[] = []
  for (let no = melhor.no; no; no = no.anterior) {
    caminho.unshift(no.id)
    if (no.instante !== -Infinity) tempos.unshift(no.instante)
  }

  return {
    caminhoIds: caminho,
    instantes: tempos,
    elos: melhor.elos,
    maximoPossivel: instantes.size,
    saturou: instantes.size > 0 && melhor.elos === instantes.size,
    participantesDistintos: new Set(caminho).size,
    maiorCorrentePorParticipante: Object.fromEntries(fim),
  }
}
