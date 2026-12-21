import { useState } from 'react'
import { Route } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ControleSegmentado } from '@/components/grafo/controle-segmentado'
import { useCaminhoMaisLongo, useCaminhoTemporal } from '@/hooks/use-grafo-confrontos'
import type { CriterioTemporal } from '@/types/grafo-confrontos'

/** Caminho simples mais longo, com o limite superior calculado pela PD no grafo condensado. */
export function SecaoCaminhoMaisLongo({ minPalpites, desabilitado }: { minPalpites: number; desabilitado: boolean }) {
  const caminho = useCaminhoMaisLongo()
  const d = caminho.data

  return (
    <section aria-labelledby="titulo-caminho" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 id="titulo-caminho" className="font-display text-2xl font-bold leading-tight">Caminho mais longo</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          A maior corrente em que cada participante venceu o seguinte, sem repetir ninguém.
        </p>
      </div>
      <Button
        variant="outline"
        className="h-11 self-start border-input px-4"
        onClick={() => caminho.mutate({ minPalpites, orcamentoMs: 10000 })}
        disabled={caminho.isPending || desabilitado}
      >
        <Route aria-hidden />
        {caminho.isPending ? 'Calculando (até 10s)…' : 'Calcular caminho mais longo'}
      </Button>
      {caminho.isError && (
        <p role="alert" className="text-sm text-destructive">Não foi possível calcular agora. Tente de novo.</p>
      )}
      {d && (
        <div aria-live="polite">
          <p className="font-display text-4xl font-bold leading-none tabular-nums">
            {d.tamanho}
            <span className="ml-1.5 font-sans text-sm font-semibold">
              de no máximo {d.limiteSuperior} participantes
            </span>
          </p>
          {/* Barra: achado × limite superior */}
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-secondary" aria-hidden>
            <div className="h-full rounded-full bg-primary" style={{ width: `${(100 * d.tamanho) / Math.max(1, d.limiteSuperior)}%` }} />
          </div>
          <p className={`mt-2 text-sm ${d.completou ? 'font-medium text-primary' : 'text-muted-foreground'}`}>
            {d.completou
              ? 'Ótimo provado: não existe caminho maior.'
              : `Melhor achado em ${(d.tempoMs / 1000).toFixed(1).replace('.', ',')}s. O ótimo está entre ${d.tamanho} e ${d.limiteSuperior}.`}
          </p>
          <details className="mt-2 text-sm">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium text-primary">Ver a corrente completa</summary>
            <p className="mt-1 break-words leading-relaxed text-muted-foreground">{d.participantes.join(' → ')}</p>
          </details>
        </div>
      )}
    </section>
  )
}

/** Corrente de vitórias no tempo (PD num DAG). Mostra quando a métrica satura. */
export function SecaoCaminhoTemporal({ minPalpites }: { minPalpites: number }) {
  const [criterio, setCriterio] = useState<CriterioTemporal>('rodada')
  const q = useCaminhoTemporal(minPalpites, criterio)
  const d = q.data
  const unidade = criterio === 'rodada' ? 'rodadas' : 'horários de jogo'

  return (
    <section aria-labelledby="titulo-temporal" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 id="titulo-temporal" className="font-display text-2xl font-bold leading-tight">Corrente no tempo</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          A venceu B, depois B venceu C num momento posterior, e assim por diante. Pode repetir participantes.
        </p>
      </div>
      <ControleSegmentado
        rotulo="Unidade de tempo"
        valor={criterio}
        onChange={setCriterio}
        opcoes={[
          { valor: 'rodada', rotulo: 'Por rodada' },
          { valor: 'jogo', rotulo: 'Por jogo' },
        ]}
      />
      {q.isLoading ? (
        <Skeleton className="h-16 w-full rounded-md" />
      ) : q.isError || !d ? (
        <p role="alert" className="text-sm text-destructive">Não foi possível calcular agora.</p>
      ) : (
        <div aria-live="polite">
          <p className="font-display text-4xl font-bold leading-none tabular-nums">
            {d.elos}
            <span className="ml-1.5 font-sans text-sm font-semibold">elos de {d.maximoPossivel} possíveis</span>
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {d.saturou
              ? `Atingiu o máximo: há uma vitória encadeada em todas as ${d.maximoPossivel} ${unidade}. Com tantos confrontos por jogo, a métrica não diferencia os participantes.`
              : `${d.participantesDistintos} participantes diferentes na corrente.`}
          </p>
          <details className="mt-2 text-sm">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium text-primary">Ver a corrente</summary>
            <p className="mt-1 break-words leading-relaxed text-muted-foreground">{d.participantes.join(' → ')}</p>
          </details>
        </div>
      )}
    </section>
  )
}
