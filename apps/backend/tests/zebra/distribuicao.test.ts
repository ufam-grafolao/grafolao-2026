import { describe, expect, it } from 'vitest'
import {
  analisarJogo,
  analisarJogos,
  intervaloWilson,
  rankingGeralZebras,
  resumirRodadas,
  rodadaDoBolao,
  zebrasPorSelecao,
  type JogoParaZebra,
  type PalpiteResultado,
  posicoesDeCompeticao,
} from '../../src/modules/zebra/zebra.distribuicao.js'

// Palpites mínimos: C = 1×0 (casa), E = 1×1 (empate), V = 0×1 (visitante).
const PLACAR = { C: [1, 0], E: [1, 1], V: [0, 1] } as const
const pal = (usuarioId: string, r: 'C' | 'E' | 'V'): PalpiteResultado =>
  ({ usuarioId, golsCasa: PLACAR[r][0], golsVisitante: PLACAR[r][1] })
// Grupo de palpiteiros: ids c01.., e01.., v01.. conforme o resultado palpitado.
const grupo = (c: number, e: number, v: number): PalpiteResultado[] => {
  const ids = (prefixo: 'c' | 'e' | 'v', n: number) =>
    Array.from({ length: n }, (_, i) => `${prefixo}${String(i + 1).padStart(2, '0')}`)
  return [
    ...ids('c', c).map(id => pal(id, 'C')),
    ...ids('e', e).map(id => pal(id, 'E')),
    ...ids('v', v).map(id => pal(id, 'V')),
  ]
}

const REAL_CASA = { golsCasa: 2, golsVisitante: 0 }
const REAL_EMPATE = { golsCasa: 2, golsVisitante: 2 }
const REAL_VISITANTE = { golsCasa: 0, golsVisitante: 1 }

const jogo = (
  id: string,
  rodada: string,
  palpites: PalpiteResultado[],
  resultado: JogoParaZebra['resultado'],
  dia = 1,
  timeCasa: string | null = 'Brasil',
  timeVisitante: string | null = 'Argentina'
): JogoParaZebra => ({ id, rodada, dataHora: new Date(2026, 5, dia), timeCasa, timeVisitante, resultado, palpites })

describe('intervaloWilson', () => {
  it('n = 0 devolve [0, 1]', () => {
    expect(intervaloWilson(0, 0)).toEqual({ inferior: 0, superior: 1 })
  })

  it('k = 0 e k = n ficam dentro de [0, 1]', () => {
    for (const [k, n] of [[0, 10], [10, 10], [0, 1], [1, 1]]) {
      const { inferior, superior } = intervaloWilson(k, n)
      expect(inferior).toBeGreaterThanOrEqual(0)
      expect(superior).toBeLessThanOrEqual(1)
      expect(inferior).toBeLessThanOrEqual(superior)
    }
    // k = 0: o limite inferior é 0; k = n: o superior é 1
    expect(intervaloWilson(0, 10).inferior).toBeCloseTo(0, 10)
    expect(intervaloWilson(10, 10).superior).toBeCloseTo(1, 10)
  })

  it('caso conhecido: 8 de 10 ≈ [0,4902; 0,9433]', () => {
    // p = 0,8; z² = 3,8416; denominador = 1,38416; centro = 0,99208/1,38416 = 0,7167;
    // margem = 1,96 × √(0,016 + 0,0096)/1,38416 = 0,2266
    const { inferior, superior } = intervaloWilson(8, 10)

    expect(inferior).toBeCloseTo(0.4902, 3)
    expect(superior).toBeCloseTo(0.9433, 3)
  })

  it('é simétrico: o intervalo de k/n espelha o de (n−k)/n', () => {
    const a = intervaloWilson(2, 10)
    const b = intervaloWilson(8, 10)

    expect(a.inferior).toBeCloseTo(1 - b.superior)
    expect(a.superior).toBeCloseTo(1 - b.inferior)
  })
})

describe('analisarJogo', () => {
  it('sem palpites devolve null', () => {
    expect(analisarJogo([], REAL_CASA)).toBeNull()
  })

  it('favorito venceu: diferença 0, força 0, não é zebra', () => {
    // 3 palpitaram casa, 1 visitante; real 2×0 → favorito = real
    const a = analisarJogo([pal('a', 'C'), pal('b', 'C'), pal('c', 'C'), pal('d', 'V')], REAL_CASA)!

    expect(a.favorito).toBe('CASA')
    expect(a.resultadoReal).toBe('CASA')
    expect(a.diferenca).toBe(0)
    expect(a.forca).toBe(0)
    expect(a.zebra).toBe(false)
    expect(a.contagem).toEqual({ CASA: 3, EMPATE: 0, VISITANTE: 1 })
    expect(a.fracoes).toEqual({ CASA: 0.75, EMPATE: 0, VISITANTE: 0.25 })
  })

  it('zebra por vitória do azarão', () => {
    // 8 casa, 2 visitante; real 0×1. Diferença = (8 − 2)/10 = 0,6 ≥ 0,5
    const a = analisarJogo(grupo(8, 0, 2), REAL_VISITANTE)!

    expect(a.favorito).toBe('CASA')
    expect(a.resultadoReal).toBe('VISITANTE')
    expect(a.diferenca).toBeCloseTo(0.6)
    expect(a.zebra).toBe(true)
  })

  it('zebra por empate: resultado real empate com favorito vencer', () => {
    // 4 casa, 1 empate; real 2×2. Diferença = (4 − 1)/5 = 0,6
    const a = analisarJogo(grupo(4, 1, 0), REAL_EMPATE)!

    expect(a.resultadoReal).toBe('EMPATE')
    expect(a.diferenca).toBeCloseTo(0.6)
    expect(a.zebra).toBe(true)
    expect(a.acertaram).toEqual(['e01'])
  })

  it('jogo de pênaltis gravado como 1×1 conta como empate', () => {
    const a = analisarJogo(grupo(4, 1, 0), { golsCasa: 1, golsVisitante: 1 })!

    expect(a.resultadoReal).toBe('EMPATE')
    expect(a.zebra).toBe(true)
  })

  it('diferença exatamente igual ao limiar conta como zebra', () => {
    // 3 casa, 1 visitante; real 0×1: (3 − 1)/4 = 0,5 = limiar
    const palpites = [pal('a', 'C'), pal('b', 'C'), pal('c', 'C'), pal('d', 'V')]

    expect(analisarJogo(palpites, REAL_VISITANTE)!.zebra).toBe(true)
    // com limiar um pouco acima, deixa de ser
    expect(analisarJogo(palpites, REAL_VISITANTE, 0.51)!.zebra).toBe(false)
  })

  it('diferença abaixo do limiar não é zebra', () => {
    // 3 casa, 2 visitante; real 0×1: (3 − 2)/5 = 0,2
    const a = analisarJogo([...grupo(3, 0, 2)], REAL_VISITANTE)!

    expect(a.diferenca).toBeCloseTo(0.2)
    expect(a.zebra).toBe(false)
  })

  it('empate entre os mais apostados com o real entre eles: diferença 0', () => {
    // 2 casa, 2 visitante, 1 empate; real 0×1 → favorito = visitante (o real), sem surpresa
    const a = analisarJogo(grupo(2, 1, 2), REAL_VISITANTE)!

    expect(a.favorito).toBe('VISITANTE')
    expect(a.diferenca).toBe(0)
    expect(a.zebra).toBe(false)
  })

  it('empate entre os mais apostados sem o real entre eles: favorito é o primeiro em CASA, EMPATE, VISITANTE', () => {
    // 2 casa, 2 visitante, 1 empate; real 2×2 → favorito = casa; diferença = (2 − 1)/5 = 0,2
    const a = analisarJogo(grupo(2, 1, 2), REAL_EMPATE)!

    expect(a.favorito).toBe('CASA')
    expect(a.diferenca).toBeCloseTo(0.2)
    expect(a.zebra).toBe(false)
  })

  it('mesmo par de frações com mais palpiteiros dá força maior', () => {
    // 80% × 20%. Com 5 pessoas (4 × 1): Wilson inf(4/5) ≈ 0,376 < sup(1/5) ≈ 0,624 → piso 0.
    // Com 60 (48 × 12): inf(48/60) ≈ 0,682 − sup(12/60) ≈ 0,318 ≈ 0,364.
    const pequeno = analisarJogo(grupo(4, 0, 1), REAL_VISITANTE)!
    const grande = analisarJogo(grupo(48, 0, 12), REAL_VISITANTE)!

    expect(pequeno.diferenca).toBeCloseTo(0.6)
    expect(grande.diferenca).toBeCloseTo(0.6)
    expect(pequeno.forca).toBe(0)
    expect(grande.forca).toBeCloseTo(0.364, 2)
    expect(grande.forca).toBeGreaterThan(pequeno.forca)
  })

  it('força = Wilson inferior do favorito − Wilson superior do real', () => {
    const a = analisarJogo(grupo(48, 0, 12), REAL_VISITANTE)!

    expect(a.forca).toBeCloseTo(intervaloWilson(48, 60).inferior - intervaloWilson(12, 60).superior)
  })

  it('acertaram traz só quem palpitou o resultado real, ordenado', () => {
    // real = visitante (0×1); acertam quem palpitou 0×1 ou 0×3, em qualquer ordem
    const palpites: PalpiteResultado[] = [
      pal('d', 'C'), pal('c', 'V'), pal('a', 'V'), pal('e', 'E'),
      { usuarioId: 'b', golsCasa: 0, golsVisitante: 3 },
    ]
    const a = analisarJogo(palpites, REAL_VISITANTE)!

    expect(a.acertaram).toEqual(['a', 'b', 'c'])
  })
})

describe('zebrasPorSelecao', () => {
  const analisar = (palpites: PalpiteResultado[], real: JogoParaZebra['resultado']) =>
    analisarJogos([jogo('j1', 'R1', palpites, real)])

  it('vitória do azarão: ele surpreende, o favorito decepciona', () => {
    const analisados = analisar(grupo(48, 0, 12), REAL_VISITANTE)
    const forca = analisados[0].forca
    const linhas = zebrasPorSelecao(analisados)

    // ordenado por nome: Argentina antes de Brasil
    expect(linhas).toEqual([
      { time: 'Argentina', surpresas: 1, forcaSurpresas: forca, decepcoes: 0, forcaDecepcoes: 0 },
      { time: 'Brasil', surpresas: 0, forcaSurpresas: 0, decepcoes: 1, forcaDecepcoes: forca },
    ])
    expect(forca).toBeGreaterThan(0)
  })

  it('empate com favorito vencer: favorito decepciona, o outro lado surpreende', () => {
    // 4 casa, 1 empate; real 2×2 → Brasil (favorito) decepciona, Argentina surpreende
    const linhas = zebrasPorSelecao(analisar(grupo(4, 1, 0), REAL_EMPATE))
    const por = Object.fromEntries(linhas.map(l => [l.time, l]))

    expect(por.Brasil).toMatchObject({ surpresas: 0, decepcoes: 1 })
    expect(por.Argentina).toMatchObject({ surpresas: 1, decepcoes: 0 })
  })

  it('empate com o visitante favorito: o visitante decepciona, o mandante surpreende', () => {
    const linhas = zebrasPorSelecao(analisar(grupo(0, 1, 4), REAL_EMPATE))
    const por = Object.fromEntries(linhas.map(l => [l.time, l]))

    expect(por.Argentina).toMatchObject({ surpresas: 0, decepcoes: 1 })
    expect(por.Brasil).toMatchObject({ surpresas: 1, decepcoes: 0 })
  })

  it('favorito era o empate e um time venceu: só surpresa, ninguém decepciona', () => {
    // 4 empate, 1 casa; real 2×0 → diferença (4 − 1)/5 = 0,6
    const linhas = zebrasPorSelecao(analisar(grupo(1, 4, 0), REAL_CASA))

    expect(linhas).toHaveLength(1)
    expect(linhas[0]).toMatchObject({ time: 'Brasil', surpresas: 1, decepcoes: 0 })
  })

  it('jogos que não são zebra não contam', () => {
    const favoritoVenceu = analisar(grupo(4, 0, 1), REAL_CASA)
    const abaixoDoLimiar = analisar(grupo(3, 0, 2), REAL_VISITANTE) // (3 − 2)/5 = 0,2

    expect(zebrasPorSelecao(favoritoVenceu)).toEqual([])
    expect(zebrasPorSelecao(abaixoDoLimiar)).toEqual([])
  })

  it('soma surpresas e forças de vários jogos', () => {
    const analisados = analisarJogos([
      jogo('j1', 'R1', grupo(48, 0, 12), REAL_VISITANTE, 1),
      jogo('j2', 'R1', grupo(48, 0, 12), REAL_VISITANTE, 2),
    ])
    const [argentina] = zebrasPorSelecao(analisados)

    expect(argentina.surpresas).toBe(2)
    expect(argentina.forcaSurpresas).toBeCloseTo(2 * analisados[0].forca)
  })

  it('ignora time sem nome (null)', () => {
    const analisados = analisarJogos([jogo('j1', 'R1', grupo(4, 0, 1), REAL_VISITANTE, 1, null, 'Argentina')])
    const linhas = zebrasPorSelecao(analisados)

    expect(linhas.map(l => l.time)).toEqual(['Argentina'])
  })
})

describe('resumirRodadas', () => {
  // R1:
  //   j1: 8 casa (c01..c08) + 2 visitante (v01, a01); real 0×1. Zebra: dif 0,6; n = 10 → força 0.
  //   j2: 48 casa + 12 visitante (v01..v12); real 0×1. Zebra: dif 0,6; n = 60 → força ≈ 0,364.
  // R2:
  //   j3: favorito venceu, não é zebra.
  const j1Palpites = [...grupo(8, 0, 0), pal('v01', 'V'), pal('a01', 'V')]
  const jogos = [
    jogo('j1', 'R1', j1Palpites, REAL_VISITANTE, 1),
    jogo('j2', 'R1', grupo(48, 0, 12), REAL_VISITANTE, 2),
    jogo('j3', 'R2', grupo(4, 0, 1), REAL_CASA, 3),
  ]
  const analisados = analisarJogos(jogos)

  it('segue a ordem de ordemRodadas e omite rodadas sem jogos', () => {
    const resumo = resumirRodadas(analisados, ['R3', 'R2', 'R1'])

    expect(resumo.map(r => r.rodada)).toEqual(['R2', 'R1'])
    expect(resumo.map(r => r.jogos)).toEqual([1, 2])
    expect(resumirRodadas(analisados, ['R1', 'R2']).map(r => r.rodada)).toEqual(['R1', 'R2'])
  })

  it('rodada sem zebra tem zebras e quemMaisZebrou vazios', () => {
    const r2 = resumirRodadas(analisados, ['R2'])[0]

    expect(r2.zebras).toEqual([])
    expect(r2.quemMaisZebrou).toEqual([])
  })

  it('a zebra da rodada é a de maior força (mesmo com menor diferença ou jogo posterior)', () => {
    const r1 = resumirRodadas(analisados, ['R1'])[0]

    expect(r1.zebras.map(z => z.jogo.id)).toEqual(['j2', 'j1'])
    expect(r1.zebras[0].forca).toBeGreaterThan(r1.zebras[1].forca)
  })

  it('quemMaisZebrou só tem quem acertou ≥ 1 zebra, ordenado por acertos e depois pela força', () => {
    const r1 = resumirRodadas(analisados, ['R1'])[0]
    const ids = r1.quemMaisZebrou.map(l => l.usuarioId)

    // v01 acertou j1 e j2 (2 acertos); v02..v12 acertaram só j2 (força ≈ 0,364);
    // a01 acertou só j1 (força 0): fica depois, apesar de vir antes no alfabeto.
    expect(ids).toEqual(['v01', ...Array.from({ length: 11 }, (_, i) => `v${String(i + 2).padStart(2, '0')}`), 'a01'])
    // quem só errou zebras (c01..c08) fica de fora
    expect(ids.some(id => id.startsWith('c'))).toBe(false)
    expect(r1.quemMaisZebrou[0]).toMatchObject({ usuarioId: 'v01', zebrasAcertadas: 2, zebrasPalpitadas: 2 })
    expect(r1.quemMaisZebrou[0].forcaAcertada).toBeCloseTo(analisados[1].forca)
  })
})

describe('resumirRodadas: surpresaMedia', () => {
  it('é a média da diferença de todos os jogos da rodada, zebras ou não', () => {
    // R1: j1 dif 0,6 e j2 dif 0,6 → 0,6. R2: j3 favorito venceu → 0.
    const analisados = analisarJogos([
      jogo('j1', 'R1', grupo(8, 0, 2), REAL_VISITANTE, 1),
      jogo('j2', 'R1', grupo(48, 0, 12), REAL_VISITANTE, 2),
      jogo('j3', 'R2', grupo(4, 0, 1), REAL_CASA, 3),
    ])
    const [r1, r2] = resumirRodadas(analisados, ['R1', 'R2'])
    expect(r1.surpresaMedia).toBeCloseTo(0.6)
    expect(r2.surpresaMedia).toBe(0)
  })

  it('rodada sem zebra pode ter surpresa média > 0', () => {
    // j4: 6 casa × 4 visitante, deu visitante → dif 0,2 (abaixo do limiar); j5: favorito venceu → 0.
    const analisados = analisarJogos([
      jogo('j4', 'R3', grupo(6, 0, 4), REAL_VISITANTE, 4),
      jogo('j5', 'R3', grupo(5, 0, 0), REAL_CASA, 5),
    ])
    const [r3] = resumirRodadas(analisados, ['R3'])
    expect(r3.zebras).toEqual([])
    expect(r3.surpresaMedia).toBeCloseTo(0.1)
  })

  it('não muda com o limiar (só as zebras mudam)', () => {
    const jogos = [jogo('j4', 'R3', grupo(6, 0, 4), REAL_VISITANTE, 4), jogo('j5', 'R3', grupo(5, 0, 0), REAL_CASA, 5)]
    const [baixo] = resumirRodadas(analisarJogos(jogos, 0.1), ['R3'])
    const [alto] = resumirRodadas(analisarJogos(jogos, 0.7), ['R3'])
    expect(baixo.zebras).toHaveLength(1)
    expect(alto.zebras).toHaveLength(0)
    expect(baixo.surpresaMedia).toBeCloseTo(alto.surpresaMedia)
  })
})

describe('rankingGeralZebras', () => {
  // 3 jogos, todos zebra (4 ou 5 casa × 1 visitante; real 0×1, dif ≥ 0,8):
  //   j1: a, b, c, d, f casa; e visitante  → só e acerta
  //   j2: a, b, c, d casa;    e visitante  → só e acerta
  //   j3: b, c, d, e casa;    a visitante  → só a acerta
  // Zebras palpitadas/acertadas: e 3/2, a 3/1, b c d 3/0, f 1/0.
  const jogos = [
    jogo('j1', 'R1', [pal('a', 'C'), pal('b', 'C'), pal('c', 'C'), pal('d', 'C'), pal('f', 'C'), pal('e', 'V')], REAL_VISITANTE, 1),
    jogo('j2', 'R1', [pal('a', 'C'), pal('b', 'C'), pal('c', 'C'), pal('d', 'C'), pal('e', 'V')], REAL_VISITANTE, 2),
    jogo('j3', 'R2', [pal('b', 'C'), pal('c', 'C'), pal('d', 'C'), pal('e', 'C'), pal('a', 'V')], REAL_VISITANTE, 3),
  ]
  const analisados = analisarJogos(jogos)

  it('todos os jogos são zebra', () => {
    expect(analisados.every(a => a.zebra)).toBe(true)
  })

  it('corta quem palpitou menos que minZebras', () => {
    const ids = rankingGeralZebras(analisados, 3).map(l => l.usuarioId)

    expect(ids).not.toContain('f') // palpitou 1
    expect(ids).toHaveLength(5)
    expect(rankingGeralZebras(analisados, 1).map(l => l.usuarioId)).toContain('f')
    expect(rankingGeralZebras(analisados, 4)).toEqual([])
  })

  it('taxa = acertadas / palpitadas, ordenada da maior para a menor', () => {
    const r = rankingGeralZebras(analisados, 3)

    expect(r[0]).toMatchObject({ usuarioId: 'e', zebrasAcertadas: 2, zebrasPalpitadas: 3 })
    expect(r[0].taxa).toBeCloseTo(2 / 3)
    expect(r[1]).toMatchObject({ usuarioId: 'a', zebrasAcertadas: 1, zebrasPalpitadas: 3 })
    expect(r[1].taxa).toBeCloseTo(1 / 3)
  })

  it('empate na taxa desempata por mais acertos, depois força e por fim id', () => {
    // b, c, d: taxa 0 e nenhum acerto → ordem pelo id
    const r = rankingGeralZebras(analisados, 3)
    expect(r.slice(2).map(l => l.usuarioId)).toEqual(['b', 'c', 'd'])

    // minZebras 1: h acerta 2 de 2 e g acerta 1 de 1 (taxa 1 nos dois) → mais acertos vence
    const casa = grupo(4, 0, 0)
    const extra = analisarJogos([
      jogo('k1', 'R1', [...casa, pal('h', 'V')], REAL_VISITANTE, 1),
      jogo('k2', 'R1', [...casa, pal('h', 'V')], REAL_VISITANTE, 2),
      jogo('k3', 'R1', [...casa, pal('g', 'V')], REAL_VISITANTE, 3),
    ])
    const ordem = rankingGeralZebras(extra, 1).filter(l => l.taxa === 1).map(l => l.usuarioId)
    expect(ordem).toEqual(['h', 'g'])
  })
})

describe('rodadaDoBolao', () => {
  it('junta os dias da fase de grupos nas 3 rodadas e mantém o mata-mata', () => {
    expect(rodadaDoBolao('Matchday 1')).toBe('Rodada 1')
    expect(rodadaDoBolao('Matchday 7')).toBe('Rodada 1')
    expect(rodadaDoBolao('Matchday 8')).toBe('Rodada 2')
    expect(rodadaDoBolao('Matchday 13')).toBe('Rodada 2')
    expect(rodadaDoBolao('Matchday 14')).toBe('Rodada 3')
    expect(rodadaDoBolao('Matchday 17')).toBe('Rodada 3')
    expect(rodadaDoBolao('Round of 32')).toBe('Round of 32')
  })
})

describe('posicoesDeCompeticao', () => {
  const l = (a: number, p: number, f: number) => ({ zebrasAcertadas: a, zebrasPalpitadas: p, forcaAcertada: f })

  it('dá a mesma posição a empates e pula a seguinte (1, 1, 3)', () => {
    const r = posicoesDeCompeticao([l(2, 9, 1.01), l(2, 9, 1.01 + 1e-12), l(2, 10, 1.12), l(1, 5, 0.5)])
    expect(r.map(x => x.posicao)).toEqual([1, 1, 3, 4])
  })

  it('não empata quando só a força difere', () => {
    expect(posicoesDeCompeticao([l(2, 9, 1.01), l(2, 9, 1.0)]).map(x => x.posicao)).toEqual([1, 2])
  })

  it('mantém a ordem e os campos das linhas', () => {
    const r = posicoesDeCompeticao([{ ...l(1, 5, 0.3), id: 'b' }, { ...l(1, 5, 0.3), id: 'a' }])
    expect(r.map(x => x.id)).toEqual(['b', 'a'])
    expect(posicoesDeCompeticao([])).toEqual([])
  })
})
