import { useState, useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { supabase } from './lib/supabaseClient'
import { gerarMensalidadesDoMesAtual } from './lib/mensalidade'
import Loading from './components/Loading'
import Layout from './layouts/Layout'
import AlunoLayout from './layouts/AlunoLayout'
import Login from './pages/auth/Login'
import AguardandoAprovacao from './pages/auth/AguardandoAprovacao'
import Home from './pages/admin/Home'
import AlunosLista from './pages/admin/alunos/AlunosLista'
import AlunoForm from './pages/admin/alunos/AlunoForm'
import AlunoVisualizar from './pages/admin/alunos/AlunoVisualizar'
import Treinos from './pages/admin/treinos/Treinos'
import TreinoHorario from './pages/admin/treinos/TreinoHorario'
import MensalidadesMeses from './pages/admin/mensalidades/MensalidadesMeses'
import MensalidadeDetalhe from './pages/admin/mensalidades/MensalidadeDetalhe'
import Eventos from './pages/admin/eventos/Eventos'
import EventoForm from './pages/admin/eventos/EventoForm'
import EventoDetalhe from './pages/admin/eventos/EventoDetalhe'
import Avisos from './pages/admin/avisos/Avisos'
import Frequencia from './pages/admin/frequencia/Frequencia'
import AlunoHome from './pages/aluno/AlunoHome'
import AlunoMensalidade from './pages/aluno/AlunoMensalidade'
import AlunoPeso from './pages/aluno/AlunoPeso'
import AlunoEventos from './pages/aluno/AlunoEventos'

function App() {
  const [session, setSession] = useState(null)
  const [carregandoSessao, setCarregandoSessao] = useState(true)
  const [perfil, setPerfil] = useState(null)
  const [carregandoPerfil, setCarregandoPerfil] = useState(false)
  const [erroCadastro, setErroCadastro] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setCarregandoSessao(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) {
      setPerfil(null)
      return
    }
    carregarPerfil()
  }, [session])

  useEffect(() => {
    if (perfil?.papel === 'admin') {
      gerarMensalidadesDoMesAtual()
    }
  }, [perfil])

  async function carregarPerfil() {
    setCarregandoPerfil(true)
    setErroCadastro('')

    const buscarPerfil = () =>
      supabase
        .from('perfil_usuario')
        .select('papel, status, aluno_id')
        .eq('user_id', session.user.id)
        .maybeSingle()

    let { data: perfilExistente } = await buscarPerfil()

    // Primeiro acesso: liga o login ao cadastro feito pelo professor, pelo e-mail
    if (!perfilExistente) {
      const { data: resultado, error } = await supabase.rpc('vincular_meu_acesso')

      if (error) {
        setErroCadastro('Não foi possível verificar seu cadastro. Tente novamente.')
      } else if (resultado && resultado.startsWith('ERRO')) {
        if (resultado !== 'ERRO: E-mail não cadastrado.') setErroCadastro(resultado.replace('ERRO: ', ''))
      } else {
        ;({ data: perfilExistente } = await buscarPerfil())
      }
    }

    if (perfilExistente?.papel !== 'admin' && perfilExistente?.aluno_id) {
      const { data: aluno } = await supabase
        .from('aluno')
        .select('ativo')
        .eq('id', perfilExistente.aluno_id)
        .maybeSingle()

      setPerfil({ ...perfilExistente, ativo: aluno?.ativo })
    } else {
      setPerfil(perfilExistente)
    }
    setCarregandoPerfil(false)
  }

  if (carregandoSessao || (session && carregandoPerfil)) {
    return <Loading />
  }

  // Não logado: só rotas públicas
  if (!session) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    )
  }

  if (perfil?.ativo === false) {
    return (
      <Routes>
        <Route path="*" element={<AguardandoAprovacao tipo="desativado" />} />
      </Routes>
    )
  }

  // Logado, mas sem perfil aprovado ainda
  if (!perfil || perfil.status === 'pendente') {
    return (
      <Routes>
        <Route
          path="*"
          element={
            <AguardandoAprovacao
              tipo={perfil ? 'aluno' : 'sem-perfil'}
              erro={erroCadastro}
              onTentarNovamente={carregarPerfil}
            />
          }
        />
      </Routes>
    )
  }

  // Logado e aprovado, mas não é admin (painel do aluno ainda não existe)
  if (perfil.papel !== 'admin') {
    return (
      <Routes>
        <Route
          path="/*"
          element={
            <AlunoLayout>
              <Routes>
                <Route path="/" element={<AlunoHome />} />
                <Route path="/mensalidade" element={<AlunoMensalidade />} />
                <Route path="/peso" element={<AlunoPeso />} />
                <Route path="/eventos" element={<AlunoEventos />} />
                <Route path="*" element={<Navigate to="/" />} />
              </Routes>
            </AlunoLayout>
          }
        />
      </Routes>
    )
  }

  // Admin aprovado: painel completo
  return (
    <Routes>
      <Route
        path="/*"
        element={
          <Layout>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/alunos" element={<AlunosLista />} />
              <Route path="/alunos/novo" element={<AlunoForm />} />
              <Route path="/alunos/:id" element={<AlunoVisualizar />} />
              <Route path="/alunos/:id/editar" element={<AlunoForm />} />
              <Route path="/treinos" element={<Treinos />} />
              <Route path="/treinos/:dia" element={<TreinoHorario />} />
              <Route path="/mensalidades" element={<MensalidadesMeses />} />
              <Route path="/mensalidades/:mes" element={<MensalidadeDetalhe />} />
              <Route path="/eventos" element={<Eventos />} />
              <Route path="/eventos/novo" element={<EventoForm />} />
              <Route path="/eventos/:id" element={<EventoDetalhe />} />
              <Route path="/eventos/:id/editar" element={<EventoForm />} />
              <Route path="/avisos" element={<Avisos />} />
              <Route path="/frequencia" element={<Frequencia />} />
              <Route path="*" element={<Navigate to="/" />} />

            </Routes>
          </Layout>
        }
      />
    </Routes>
  )
}

export default App