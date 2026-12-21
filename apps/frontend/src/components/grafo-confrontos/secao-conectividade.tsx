import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import type { ConectividadeResponse } from '@/types/grafo-confrontos'

// Conectividade do grafo dirigido (substitui a lista de ciclos, a pedido da orientadora).
// A faixa mostra o grafo condensado em três camadas: quem está acima do bloco
// principal, o bloco (todos se vencem em ciclo) e quem está abaixo.

const camadas = [
  { chave: 'acima', rotulo: 'Acima', cor: 'bg-chart-2', explicacao: 'Vencem o bloco no saldo e nenhuma cadeia de vitórias volta até eles.' },
  { chave: 'bloco', rotulo: 'Bloco principal', cor: 'bg-primary', explicacao: 'De qualquer um dá para chegar a qualquer outro por uma cadeia de vitórias.' },
  { chave: 'abaixo', rotulo: 'Abaixo', cor: 'bg-chart-4', explicacao: 'Perdem para o bloco e não alcançam ninguém dele.' },
  { chave: 'separados', rotulo: 'Sem relação', cor: 'bg-muted-foreground/40', explicacao: 'Nem alcançam o bloco nem são alcançados por ele.' },
] as const

export function SecaoConectividade({
  dados,
  isLoading,
  onEscolherNome,
}: {
  dados: ConectividadeResponse | undefined
  isLoading: boolean
  onEscolherNome: (nome: string) => void
}) {
  const [aberta, setAberta] = useState<string | null>(null)

  if (isLoading || !dados) {
    return (
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5" aria-busy>
        <Skeleton className="h-7 w-56 rounded" />
        <Skeleton className="h-4 w-full rounded" />
        <Skeleton className="h-10 w-full rounded-md" />
      </section>
    )
  }

  const { maiorComponente: m } = dados
  const contagens: Record<string, string[] | number> = {
    acima: dados.acima,
    bloco: m.tamanho,
    abaixo: dados.abaixo,
    separados: dados.separados,
  }
  const tamanho = (c: string) => {
    const v = contagens[c]
    return typeof v === 'number' ? v : v.length
  }
  const total = camadas.reduce((s, c) => s + tamanho(c.chave), 0) || 1
  const visiveis = camadas.filter((c) => tamanho(c.chave) > 0)
  // ?? 0: tolera backend antigo, sem o campo
  const semConfrontos = dados.semConfrontos?.length ?? 0

  return (
    <section aria-labelledby="titulo-conectividade" className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 id="titulo-conectividade" className="font-display text-2xl font-bold leading-tight">Conectividade</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {m.tamanho.toLocaleString('pt-BR')} participantes formam um bloco em que todos se vencem em ciclo.
          Quem não entra nele fica acima ou abaixo, numa hierarquia sem volta.
        </p>
      </div>

      {/* Faixa proporcional das camadas */}
      <div>
        <div className="flex h-10 w-full overflow-hidden rounded-md" role="img"
          aria-label={visiveis.map((c) => `${c.rotulo}: ${tamanho(c.chave)}`).join(', ')}>
          {visiveis.map((c) => (
            <div
              key={c.chave}
              className={`${c.cor} flex min-w-8 items-center justify-center text-sm font-semibold tabular-nums text-background`}
              style={{ flexGrow: tamanho(c.chave) / total, flexBasis: 0 }}
              title={`${c.rotulo}: ${tamanho(c.chave)}`}
            >
              {tamanho(c.chave)}
            </div>
          ))}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
          {visiveis.map((c) => (
            <li key={c.chave} className="flex items-center gap-1.5">
              <span className={`size-2.5 rounded-sm ${c.cor}`} aria-hidden />
              {c.rotulo}
            </li>
          ))}
        </ul>
        {semConfrontos > 0 && (
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            {semConfrontos === 1
              ? '1 participante do recorte não tem nenhum confronto e fica de fora da faixa.'
              : `${semConfrontos.toLocaleString('pt-BR')} participantes do recorte não têm nenhum confronto e ficam de fora da faixa.`}
          </p>
        )}
      </div>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg bg-secondary/60 px-3.5 py-3">
          <dt className="text-[13px] font-semibold text-muted-foreground">κ do bloco</dt>
          <dd className="mt-1 font-display text-3xl font-bold leading-none tabular-nums">{m.kappa}</dd>
          <dd className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
            Menor número de pessoas cuja saída quebra o bloco.
          </dd>
        </div>
        <div className="rounded-lg bg-secondary/60 px-3.5 py-3">
          <dt className="text-[13px] font-semibold text-muted-foreground">Corte mínimo</dt>
          <dd className="mt-1 flex flex-wrap gap-1.5">
            {m.corteMinimo.length === 0 ? (
              <span className="text-sm text-muted-foreground">—</span>
            ) : (
              m.corteMinimo.slice(0, 6).map((nome) => (
                <BotaoNome key={nome} nome={nome} onClick={onEscolherNome} />
              ))
            )}
            {m.corteMinimo.length > 6 && <span className="text-sm text-muted-foreground">+{m.corteMinimo.length - 6}</span>}
          </dd>
          {m.par && (
            <dd className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
              Sem {m.corteMinimo.length === 1 ? 'essa pessoa' : 'essas pessoas'}, {m.par.de} deixa de alcançar {m.par.para}.
            </dd>
          )}
        </div>
        <div className="rounded-lg bg-secondary/60 px-3.5 py-3">
          <dt className="text-[13px] font-semibold text-muted-foreground">Componentes fortemente conexas</dt>
          <dd className="mt-1 font-display text-3xl font-bold leading-none tabular-nums">{dados.totalComponentes}</dd>
          <dd className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
            O bloco e mais {dados.totalComponentes - 1} {dados.totalComponentes - 1 === 1 ? 'grupo' : 'grupos'} menores.
          </dd>
        </div>
      </dl>

      {/* Quem está fora do bloco */}
      <div className="flex flex-col divide-y divide-border rounded-md border border-border">
        {camadas.filter((c) => c.chave !== 'bloco' && tamanho(c.chave) > 0).map((c) => {
          const nomes = contagens[c.chave] as string[]
          const expandida = aberta === c.chave
          return (
            <div key={c.chave}>
              <button
                type="button"
                onClick={() => setAberta(expandida ? null : c.chave)}
                aria-expanded={expandida}
                className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 px-3 text-left text-sm hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className={`size-2.5 shrink-0 rounded-sm ${c.cor}`} aria-hidden />
                <span className="font-medium">{c.rotulo}</span>
                <span className="tabular-nums text-muted-foreground">{nomes.length}</span>
                <span className="ml-auto hidden text-[13px] text-muted-foreground md:inline">{c.explicacao}</span>
                <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform duration-150 ${expandida ? 'rotate-180' : ''}`} aria-hidden />
              </button>
              {expandida && (
                <div className="flex flex-wrap gap-1.5 px-3 pb-3">
                  <p className="w-full text-[13px] text-muted-foreground md:hidden">{c.explicacao}</p>
                  {nomes.map((nome) => <BotaoNome key={nome} nome={nome} onClick={onEscolherNome} />)}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <p className="text-[13px] text-muted-foreground">
        Calculado no grafo dirigido: o sentido das vitórias importa. Clique num nome para localizá-lo no grafo.
      </p>
    </section>
  )
}

function BotaoNome({ nome, onClick }: { nome: string; onClick: (nome: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onClick(nome)}
      className="min-h-8 cursor-pointer rounded-full bg-background px-2.5 text-sm ring-1 ring-border hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
    >
      {nome}
    </button>
  )
}
