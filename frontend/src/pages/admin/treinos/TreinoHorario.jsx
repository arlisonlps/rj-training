import { useState, useEffect, useMemo, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useAutoAnimate } from '@formkit/auto-animate/react'
import { ArrowLeft, UserPlus, UserMinus, Info } from 'lucide-react'
import { supabase } from '../../../lib/supabaseClient'
import { hojeEmBelem } from '../../../domain/mensalidade'
import Loading from '../../../components/Loading'

const OFFSET_DIA = { terca: 1, quarta: 2, quinta: 3 }
const horarios = ['06h', '07h', '17h', '18h']
const nomesDias = { terca: 'Terça', quarta: 'Quarta', quinta: 'Quinta' }

function inicioDaSemanaDate() {
  const hoje = new Date()
  const diaSemana = hoje.getDay()
  const diferenca = diaSemana === 0 ? -6 : 1 - diaSemana
  const segunda = new Date(hoje)
  segunda.setDate(hoje.getDate() + diferenca)
  segunda.setHours(0, 0, 0, 0)
  return segunda
}

function inicioDaSemanaStr() {
  return inicioDaSemanaDate().toISOString().split('T')[0]
}

function dataDoDia(dia) {
  const data = new Date(inicioDaSemanaDate())
  data.setDate(data.getDate() + OFFSET_DIA[dia])
  return data
}

function formatarData(dia) {
  const data = dataDoDia(dia)
  const d = String(data.getDate()).padStart(2, '0')
  const m = String(data.getMonth() + 1).padStart(2, '0')
  return `${d}/${m}/${data.getFullYear()}`
}

function TreinoHorario() {
  const { dia } = useParams()
  const [horarioSelecionado, setHorarioSelecionado] = useState('06h')
  const [alunos, setAlunos] = useState([])
  const [idsAtrasados, setIdsAtrasados] = useState(new Set())
  const [presencasDoDia, setPresencasDoDia] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erroCarga, setErroCarga] = useState('')

  const [alunoParaAdicionar, setAlunoParaAdicionar] = useState('')
  const [adicionando, setAdicionando] = useState(false)
  const [erroAdicionar, setErroAdicionar] = useState('')
  const [removendoId, setRemovendoId] = useState(null)
  const [listaRef] = useAutoAnimate()

  const diaFuturo = dataDoDia(dia).getTime() > Date.now()

  const carregar = useCallback(async () => {
    const [alunosRes, atrasadosRes, presencasRes] = await Promise.all([
      supabase.from('aluno').select('id, nome, ativo').order('nome'),
      supabase.from('mensalidade').select('aluno_id').neq('status', 'pago').lt('data_vencimento', hojeEmBelem()),
      supabase
        .from('presenca')
        .select('aluno_id, horario')
        .eq('presente', true)
        .eq('dia_semana', dia)
        .eq('semana_referencia', inicioDaSemanaStr()),
    ])

    const falha = alunosRes.error || atrasadosRes.error || presencasRes.error
    if (falha) {
      console.error('Erro ao carregar o treino:', falha)
      setErroCarga('Não foi possível carregar a lista deste treino.')
      setCarregando(false)
      return
    }

    setErroCarga('')
    setAlunos(alunosRes.data || [])
    setIdsAtrasados(new Set((atrasadosRes.data || []).map((m) => m.aluno_id)))
    setPresencasDoDia(presencasRes.data || [])
    setCarregando(false)
  }, [dia])

  useEffect(() => {
    setCarregando(true)
    carregar()
  }, [carregar])

  const nomePorId = useMemo(() => new Map(alunos.map((a) => [a.id, a.nome])), [alunos])

  const presentesNoHorario = presencasDoDia
    .filter((p) => p.horario === horarioSelecionado)
    .map((p) => ({ alunoId: p.aluno_id, nome: nomePorId.get(p.aluno_id) || 'Aluno' }))
    .sort((a, b) => a.nome.localeCompare(b.nome))

  const idsPresentesNoDia = new Set(presencasDoDia.map((p) => p.aluno_id))
  const disponiveis = alunos.filter((a) => a.ativo && !idsAtrasados.has(a.id) && !idsPresentesNoDia.has(a.id))

  async function adicionarAluno() {
    if (!alunoParaAdicionar) return

    setAdicionando(true)
    setErroAdicionar('')

    const { error } = await supabase.from('presenca').upsert(
      {
        aluno_id: alunoParaAdicionar,
        dia_semana: dia,
        horario: horarioSelecionado,
        semana_referencia: inicioDaSemanaStr(),
        presente: true,
      },
      { onConflict: 'aluno_id,dia_semana,horario,semana_referencia' }
    )

    setAdicionando(false)

    if (error) {
      setErroAdicionar('Erro ao registrar presença: ' + error.message)
      return
    }

    setAlunoParaAdicionar('')
    carregar()
  }

  async function removerAluno(alunoId, nome) {
    const confirmado = window.confirm(`Tirar ${nome} da lista deste horário?`)
    if (!confirmado) return

    setRemovendoId(alunoId)

    const { error } = await supabase.from('presenca').upsert(
      {
        aluno_id: alunoId,
        dia_semana: dia,
        horario: horarioSelecionado,
        semana_referencia: inicioDaSemanaStr(),
        presente: false,
      },
      { onConflict: 'aluno_id,dia_semana,horario,semana_referencia' }
    )

    setRemovendoId(null)

    if (error) {
      alert('Erro ao remover aluno: ' + error.message)
      return
    }

    carregar()
  }

  if (carregando) return <Loading />

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <Link to="/treinos" className="p-2 rounded-lg hover:bg-hover text-ink/60">
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h2 className="text-2xl font-bold text-campo-dark">{nomesDias[dia] || dia}</h2>
          <p className="text-sm text-ink/50">{formatarData(dia)}</p>
        </div>
      </div>

      <div className="flex gap-2 mb-4">
        {horarios.map((h) => (
          <button
            key={h}
            onClick={() => setHorarioSelecionado(h)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all active:scale-95 ${horarioSelecionado === h
              ? 'bg-campo text-white'
              : 'bg-surface border border-border-strong text-ink/60 hover:bg-hover'
              }`}
          >
            {h}
          </button>
        ))}
      </div>

      <div className="flex items-start gap-2 bg-campo-light text-campo-dark text-xs rounded-lg px-3 py-2.5 mb-4">
        <Info size={14} className="shrink-0 mt-0.5" />
        Quem você adicionar neste horário conta como presença. Alunos com mensalidade atrasada ou desativados não aparecem na lista.
      </div>

      {erroCarga && (
        <div className="bg-brick-light text-brick text-sm rounded-xl px-4 py-3 mb-4 flex items-center justify-between gap-3">
          <span>{erroCarga}</span>
          <button type="button" onClick={carregar} className="text-xs font-semibold underline shrink-0">
            Tentar de novo
          </button>
        </div>
      )}

      {diaFuturo ? (
        <p className="text-sm text-ink/60 mb-4">A presença só pode ser registrada a partir do dia do treino.</p>
      ) : (
        <div className="flex flex-col sm:flex-row gap-2 mb-4">
          <select
            value={alunoParaAdicionar}
            onChange={(e) => setAlunoParaAdicionar(e.target.value)}
            className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-border-strong text-sm focus:outline-none focus:ring-2 focus:ring-campo/30 focus:border-campo"
          >
            <option value="">Adicionar aluno neste horário...</option>
            {disponiveis.map((a) => (
              <option key={a.id} value={a.id}>{a.nome}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={adicionarAluno}
            disabled={!alunoParaAdicionar || adicionando}
            className="shrink-0 flex items-center justify-center gap-1.5 bg-campo text-white text-xs font-semibold px-3 py-2 rounded-lg hover:bg-campo-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <UserPlus size={14} />
            {adicionando ? 'Adicionando...' : 'Adicionar'}
          </button>
        </div>
      )}
      {erroAdicionar && <p className="text-brick text-xs mb-3">{erroAdicionar}</p>}

      <p className="text-xs font-semibold text-ink/50 mb-2">
        {presentesNoHorario.length} {presentesNoHorario.length === 1 ? 'aluno' : 'alunos'} às {horarioSelecionado}
      </p>

      <ul ref={listaRef} className="space-y-2">
        {presentesNoHorario.map((item) => (
          <li
            key={item.alunoId}
            className="flex items-center justify-between gap-2 bg-surface border border-border rounded-xl px-4 py-3 shadow-sm"
          >
            <span className="font-medium text-sm">{item.nome}</span>
            <button
              type="button"
              disabled={removendoId === item.alunoId}
              onClick={() => removerAluno(item.alunoId, item.nome)}
              title="Tirar deste horário"
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-hover text-ink/60 hover:bg-brick-light hover:text-brick transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <UserMinus size={14} />
              {removendoId === item.alunoId ? 'Removendo...' : 'Remover'}
            </button>
          </li>
        ))}
        {presentesNoHorario.length === 0 && (
          <p className="text-sm text-ink/50 py-6 text-center">Nenhum aluno nesse horário.</p>
        )}
      </ul>
    </div>
  )
}

export default TreinoHorario
