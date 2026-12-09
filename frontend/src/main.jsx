import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

const rotulos = { SECRETARIA: 'Secretaria', ALUNO: 'Aluno', PROFESSOR: 'Professor',
  PREVISTA: 'Prevista', ATIVA: 'Ativa', CANCELADA: 'Cancelada',
  OBRIGATORIA: 'Obrigatória', OPTATIVA: 'Optativa' }

async function chamada(url, method = 'GET', body) {
  const headers = {}
  if (method !== 'GET') {
    const csrf = await fetch('/api/csrf')
    if (!csrf.ok) throw new Error('Falha ao iniciar a operação.')
    const token = await csrf.json()
    headers[token.headerName] = token.token
    if (body && !(body instanceof URLSearchParams)) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(body)
    }
  }
  const resposta = await fetch('/api' + url, { method, body, headers })
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => ({}))
    throw Object.assign(new Error(erro.mensagem ?? ({
      401: 'Usuário ou senha inválidos, ou sessão expirada.',
      403: 'Acesso negado. Entre novamente se a sessão expirou.'
    }[resposta.status] || 'Falha ao acessar o sistema.')), { status: resposta.status })
  }
  return resposta.headers.get('content-type')?.includes('application/json') ? resposta.json() : null
}

function Campo({ nome, titulo, tipo = 'text', opcional, ...props }) {
  return <label>{titulo}<input name={nome} type={tipo} required={!opcional} {...props} /></label>
}

function Escolha({ nome, titulo, opcoes, valor, mudar, inicial }) {
  return <label>{titulo}<select name={nome} required value={valor} defaultValue={inicial} onChange={mudar}>
    <option value="">Selecione</option>
    {opcoes.map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
  </select></label>
}

function Formulario({ titulo, children, enviar, botao = 'Salvar', cancelar, principal }) {
  return <form className="card" onSubmit={event => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    enviar(Object.fromEntries(data), data)
  }}>
    {principal ? <h1>{titulo}</h1> : <h2>{titulo}</h2>}
    {children}
    <div className="acoes formulario-acoes"><button type="submit">{botao}</button>
      {cancelar && <button type="button" className="secundario" onClick={cancelar}>Cancelar edição</button>}</div>
  </form>
}

const etiquetas = { usuarios: 'Pessoas', cursos: 'Cursos', disciplinas: 'Disciplinas', semestres: 'Semestres' }

function Marca({ clara = false }) {
  return <div className={'marca' + (clara ? ' marca-clara' : '')}>
    <span className="simbolo" aria-hidden="true">U<span>.</span></span>
    <span className="assinatura"><strong>UFTRASH</strong><small>Portal de Matrículas</small></span>
  </div>
}

function Cabecalho({ categoria, titulo, descricao, acao }) {
  return <div className="cabecalho">
    <div><p className="categoria">{categoria}</p><h1>{titulo}</h1><p className="descricao">{descricao}</p></div>
    {acao}
  </div>
}

function Selo({ children, estado = 'neutro' }) {
  return <span className={'selo selo-' + estado}>{children}</span>
}

function Vazio({ children }) {
  return <p className="vazio">{children}</p>
}

function Opcoes({ itens, atual, mudar, rotulo }) {
  return <nav className="abas" aria-label={rotulo}>
    {Object.entries(itens).map(([id, texto]) => <button type="button" key={id}
      aria-pressed={atual === id} onClick={() => mudar(id)}>{texto}</button>)}
  </nav>
}

const opcoes = itens => itens.map(i => [i.id, i.nome])
const dataCurta = valor => new Date(valor).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const textoBusca = texto => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const idProps = { pattern: '[a-z0-9][a-z0-9._\\-]{0,39}', maxLength: 40,
  title: 'Use letras minúsculas, números, ponto, hífen ou sublinhado.' }

function dataParaCampo(valor) {
  if (!valor) return ''
  const data = new Date(valor)
  const local = new Date(data.getTime() - data.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

function Secretaria({ ocupada, executar }) {
  const [dados, setDados] = useState(null)
  const [secao, setSecao] = useState('usuarios')
  const [edicao, setEdicao] = useState(null)
  const [versao, setVersao] = useState(0)
  const [busca, setBusca] = useState('')
  const [erroForm, setErroForm] = useState('')
  const editor = useRef(null)
  const atualizar = async () => setDados(await chamada('/secretaria'))
  useEffect(() => { executar(atualizar) }, [])
  useEffect(() => {
    if (edicao) editor.current?.querySelector('input:not([readonly]), select')?.focus()
  }, [edicao])

  function selecionar(registro) {
    setEdicao(registro)
    setErroForm('')
    setVersao(anterior => anterior + 1)
  }

  function mudarSecao(proxima) {
    setSecao(proxima)
    setBusca('')
    selecionar(null)
  }

  const salvar = (corpo) => executar(async () => {
    await chamada('/secretaria/' + secao, 'PUT', { ...corpo, id: edicao?.id ?? corpo.id })
    await atualizar()
    selecionar(null)
  }, 'Alterações salvas.')

  const usuarios = dados?.usuarios.filter(u => u.perfil !== 'SECRETARIA') ?? []
  const lista = dados ? (secao === 'usuarios' ? usuarios : dados[secao]) : []
  const cursos = dados?.cursos ?? []
  const disciplinas = dados?.disciplinas ?? []
  const professores = usuarios.filter(u => u.perfil === 'PROFESSOR')
  const encontrados = lista.filter(item => textoBusca([item.id, item.nome, rotulos[item.perfil]].filter(Boolean).join(' '))
    .includes(textoBusca(busca.trim())))
  const impedimento = {
    disciplinas: !cursos.length || !professores.length ? 'Cadastre um curso e um professor antes de criar uma disciplina.' : '',
    semestres: !disciplinas.length ? 'Cadastre pelo menos uma disciplina antes de criar uma oferta.' : ''
  }[secao]
  const singular = { usuarios: 'pessoa', cursos: 'curso', disciplinas: 'disciplina', semestres: 'semestre' }[secao]

  return <>
    <Cabecalho categoria="Secretaria" titulo="Gestão acadêmica"
      descricao="Organize pessoas, cursos, disciplinas e ofertas por semestre."
      acao={<button className="secundario" disabled={ocupada} onClick={() => executar(atualizar)}>Atualizar dados</button>} />
    <fieldset disabled={ocupada} aria-label="Seções da gestão acadêmica">
      <Opcoes itens={etiquetas} atual={secao} mudar={mudarSecao} rotulo="Cadastros" />
    </fieldset>
    {dados && <div className="gestao">
      <section className="painel-lista" aria-labelledby="titulo-cadastros">
        <div className="linha-titulo">
          <h2 id="titulo-cadastros">{etiquetas[secao]}</h2>
          <Selo>{lista.length}</Selo>
        </div>
        {lista.length > 0 && <Campo nome="busca-cadastros" titulo="Buscar cadastro"
          tipo="search" placeholder={secao === 'semestres' ? 'Número do semestre' : 'Nome ou identificador'} opcional
          value={busca} onChange={e => setBusca(e.target.value)} />}
        {!encontrados.length ? <Vazio>{busca ? 'Nenhum resultado para a busca.' : 'Nenhum cadastro nesta seção.'}</Vazio> :
          <ul className="lista-registros">{encontrados.map(item => {
            const semestre = secao === 'semestres'
            const periodo = semestre && (item.encerrado ? 'Encerrado' :
              new Date(item.fim) <= new Date() ? 'Aguardando encerramento' :
              new Date(item.inicio) > new Date() ? 'Agendado' : 'Matrículas abertas')
            return <li key={item.id} className={edicao?.id === item.id ? 'registro selecionado' : 'registro'}>
              <div className="linha-titulo">
                <div><strong>{item.nome ?? item.id}</strong><p>{semestre
                  ? dataCurta(item.inicio) + ' a ' + dataCurta(item.fim)
                  : [item.id, rotulos[item.perfil], item.creditos && item.creditos + ' créditos'].filter(Boolean).join(' · ')}</p></div>
                {!item.encerrado && <button type="button" className="secundario compacto" disabled={ocupada}
                  aria-label={'Editar ' + (item.nome ?? item.id)} onClick={() => selecionar(item)}>Editar</button>}
              </div>
              {semestre && <>
                <Selo estado={periodo === 'Matrículas abertas' ? 'positivo' : 'neutro'}>{periodo}</Selo>
                <details><summary>Disciplinas ofertadas ({item.ofertas.length})</summary>
                  <ul>{item.ofertas.map(o => <li key={o.disciplina}>
                    {disciplinas.find(d => d.id === o.disciplina)?.nome} · {rotulos[o.situacao]}
                  </li>)}</ul>
                </details>
                <details><summary>Simulador de cobrança ({item.cobrancas.length})</summary>
                  {!item.cobrancas.length && <p>Nenhuma atualização de cobrança.</p>}
                  {item.cobrancas.map(c => <p key={c.aluno}>{c.aluno} · {c.disciplinas.length} disciplina(s) · {dataCurta(c.atualizadaEm)}</p>)}
                </details>
                {periodo === 'Aguardando encerramento' && <button disabled={ocupada} onClick={() => executar(async () => {
                  await chamada('/secretaria/semestres/' + item.id + '/encerrar', 'POST')
                  await atualizar()
                  if (edicao?.id === item.id) selecionar(null)
                }, 'Semestre encerrado.')}>Encerrar período</button>}
              </>}
            </li>
          })}</ul>}
      </section>
      {impedimento ? <Vazio>{impedimento}</Vazio> :
        <fieldset disabled={ocupada} className="painel-editor" ref={editor}>
          <Formulario key={versao} titulo={(edicao ? 'Editar ' : 'Cadastrar ') + singular} botao={edicao ? 'Salvar alterações' : 'Cadastrar'}
            cancelar={edicao ? () => selecionar(null) : undefined}
            enviar={(v, f) => {
              if (secao === 'cursos') return salvar({ ...v, creditos: Number(v.creditos) })
              if (secao === 'usuarios') return salvar({ ...v, perfil: edicao?.perfil ?? v.perfil })
              if (secao !== 'semestres') return salvar(v)
              const ofertas = f.getAll('disciplina')
              if (!ofertas.length) return setErroForm('Selecione ao menos uma disciplina.')
              if (new Date(v.inicio) >= new Date(v.fim)) return setErroForm('O fim das matrículas deve ser posterior ao início.')
              setErroForm('')
              return salvar({ id: v.id, inicio: new Date(v.inicio).toISOString(), fim: new Date(v.fim).toISOString(), disciplinas: ofertas })
            }}>
            <Campo nome="id" titulo={secao === 'usuarios' ? 'Usuário' : secao === 'semestres' ? 'Semestre' : 'Identificador'}
              {...idProps} defaultValue={edicao?.id ?? ''} readOnly={!!edicao}
              placeholder={secao === 'semestres' ? 'Ex.: 2027-1' : undefined} />
            {secao !== 'semestres' && <Campo nome="nome" titulo="Nome" defaultValue={edicao?.nome ?? ''} />}
            {secao === 'usuarios' && <>
              {edicao ? <Campo nome="perfil" titulo="Perfil" value={rotulos[edicao.perfil]} readOnly /> :
                <Escolha nome="perfil" titulo="Perfil" opcoes={[['ALUNO', 'Aluno'], ['PROFESSOR', 'Professor']]} />}
              <Campo nome="senha" titulo={edicao ? 'Nova senha (opcional)' : 'Senha'} tipo="password" minLength={8}
                maxLength={72} opcional={!!edicao} autoComplete="new-password" />
            </>}
            {secao === 'cursos' && <Campo nome="creditos" titulo="Créditos" tipo="number" min="1" defaultValue={edicao?.creditos ?? ''} />}
            {secao === 'disciplinas' && <>
              <Escolha nome="curso" titulo="Curso" opcoes={opcoes(cursos)} inicial={edicao?.curso} />
              <Escolha nome="professor" titulo="Professor" opcoes={opcoes(professores)} inicial={edicao?.professor} />
            </>}
            {secao === 'semestres' && <>
              <div className="datas">
                <Campo nome="inicio" titulo="Início das matrículas" tipo="datetime-local" defaultValue={dataParaCampo(edicao?.inicio)} />
                <Campo nome="fim" titulo="Fim das matrículas" tipo="datetime-local" defaultValue={dataParaCampo(edicao?.fim)} />
              </div>
              <fieldset className="checks"><legend>Disciplinas ofertadas</legend>
                {disciplinas.map(d => <label key={d.id}><input type="checkbox" value={d.id} name="disciplina"
                  defaultChecked={edicao?.ofertas.some(o => o.disciplina === d.id)} />{d.nome}</label>)}
              </fieldset>
              {erroForm && <p className="erro" role="alert">{erroForm}</p>}
            </>}
          </Formulario>
        </fieldset>}
    </div>}
  </>
}

function AreaAcademica({ perfil, ocupada, executar }) {
  const aluno = perfil === 'ALUNO'
  const rota = aluno ? '/aluno/' : '/professor/'
  const [semestres, setSemestres] = useState([])
  const [id, setId] = useState('')
  const [painel, setPainel] = useState(null)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const atualizar = () => executar(async () => {
    const lista = await chamada('/semestres')
    const proximo = lista.includes(id) ? id : lista[0] ?? ''
    setSemestres(lista)
    setId(proximo)
    setPainel(proximo ? await chamada(rota + proximo) : null)
  })
  useEffect(() => { atualizar() }, [])

  const alterar = (metodo, disciplina, tipo) => executar(async () => {
    const base = rota + id + '/matriculas'
    if (metodo === 'POST') await chamada(base, metodo, { disciplina, tipo })
    else await chamada(base + '/' + disciplina, metodo)
    setPainel(await chamada(rota + id))
  }, metodo === 'POST' ? 'Matrícula registrada.' : 'Matrícula cancelada.')

  const termo = textoBusca(busca.trim())
  const inscricoes = painel?.matriculas ?? []
  const obrigatorias = inscricoes.filter(m => m.tipo === 'OBRIGATORIA').length
  const optativas = inscricoes.filter(m => m.tipo === 'OPTATIVA').length
  const ofertas = painel?.ofertas ?? []
  const visiveis = aluno ? ofertas.filter(o => {
    const inscrito = inscricoes.some(m => m.disciplina === o.disciplina.id)
    const corresponde = textoBusca(o.disciplina.nome + ' ' + o.disciplina.id).includes(termo)
    return corresponde && (filtro === 'todos' || inscrito)
  }) : (painel ?? []).filter(t => {
    const nomes = t.alunos.map(a => a.nome + ' ' + a.id).join(' ')
    return textoBusca(t.disciplina.nome + ' ' + nomes).includes(termo)
  })

  return <>
    <Cabecalho categoria={rotulos[perfil]} titulo={aluno ? 'Minhas matrículas' : 'Minhas turmas'}
      descricao={aluno ? 'Consulte a oferta do semestre e organize suas disciplinas.' : 'Consulte as disciplinas sob sua responsabilidade e a lista de inscritos.'}
      acao={<button className="secundario" onClick={atualizar} disabled={ocupada}>Atualizar dados</button>} />
    {!semestres.length ? (!ocupada && <Vazio>Nenhum semestre disponível.</Vazio>) :
      <fieldset disabled={ocupada} className="barra-filtros" aria-label="Filtros do painel">
        <Escolha nome="semestre" titulo="Semestre" valor={id} opcoes={semestres.map(s => [s, s])} mudar={e => {
          const proximo = e.target.value
          setId(proximo)
          setPainel(null)
          setBusca('')
          setFiltro('todos')
          if (proximo) executar(async () => setPainel(await chamada(rota + proximo)))
        }} />
        <Campo nome="busca" titulo={aluno ? 'Buscar disciplina' : 'Buscar turma ou aluno'}
          tipo="search" value={busca} onChange={e => setBusca(e.target.value)} opcional
          placeholder={aluno ? 'Nome ou código da disciplina' : 'Nome da disciplina ou do aluno'} />
      </fieldset>}
    {painel && aluno && <>
      <div className="indicadores">
        <div><span>Período</span><Selo estado={painel.aberto ? 'positivo' : 'neutro'}>{painel.aberto ? 'Matrículas abertas' : 'Matrículas fechadas'}</Selo></div>
        <div><span>Obrigatórias</span><strong>{obrigatorias} <small>/ 4</small></strong></div>
        <div><span>Optativas</span><strong>{optativas} <small>/ 2</small></strong></div>
      </div>
      <Opcoes itens={{ todos: 'Todas as disciplinas', minhas: 'Minhas inscrições' }} atual={filtro} mudar={setFiltro} rotulo="Visualizar disciplinas" />
      {!visiveis.length && <Vazio>{termo ? 'Nenhuma disciplina corresponde à busca.' : filtro === 'minhas'
        ? 'Você ainda não tem inscrições neste semestre.' : 'Nenhuma disciplina ofertada neste semestre.'}</Vazio>}
      <div className="grade grade-ofertas">{visiveis.map(({ disciplina, situacao, ocupadas }) => {
        const inscricao = inscricoes.find(m => m.disciplina === disciplina.id)
        const lotada = ocupadas >= 60
        const indisponivel = !painel.aberto || lotada || ocupada
        return <article className="card oferta" key={disciplina.id}>
          <div className="linha-titulo"><span className="codigo">{disciplina.id}</span>
            <Selo estado={situacao === 'ATIVA' ? 'positivo' : situacao === 'CANCELADA' ? 'negativo' : 'neutro'}>{rotulos[situacao]}</Selo></div>
          <h2>{disciplina.nome}</h2>
          <p className="vagas">{lotada ? 'Turma lotada' : (60 - ocupadas) + ' de 60 vagas disponíveis'}</p>
          {inscricao ? <div className="acoes fim-card">
            <Selo estado="positivo">{rotulos[inscricao.tipo]} · Matriculado</Selo>
            <button className="secundario" disabled={!painel.aberto || ocupada} onClick={() => alterar('DELETE', disciplina.id)}>Cancelar matrícula</button>
          </div> : <div className="acoes fim-card">
            <button disabled={indisponivel || obrigatorias >= 4} onClick={() => alterar('POST', disciplina.id, 'OBRIGATORIA')}>Obrigatória</button>
            <button className="secundario" disabled={indisponivel || optativas >= 2} onClick={() => alterar('POST', disciplina.id, 'OPTATIVA')}>Optativa</button>
          </div>}
        </article>
      })}</div>
    </>}
    {painel && !aluno && <>
      {!visiveis.length && <Vazio>{termo ? 'Nenhuma turma corresponde à busca.' : 'Você não tem turmas neste semestre.'}</Vazio>}
      <div className="grade grade-turmas">{visiveis.map(t => <article key={t.disciplina.id} className="card">
        <div className="linha-titulo"><span className="codigo">{t.disciplina.id}</span><Selo>{rotulos[t.situacao]}</Selo></div>
        <h2>{t.disciplina.nome}</h2><p className="vagas">{t.alunos.length} {t.alunos.length === 1 ? 'aluno inscrito' : 'alunos inscritos'}</p>
        {t.alunos.length ? <ul className="lista-alunos">{t.alunos.map(a => <li key={a.id}><strong>{a.nome}</strong><small>{a.id}</small></li>)}</ul> : <p>Sem matrículas.</p>}
      </article>)}</div>
    </>}
  </>
}

function App() {
  const [pessoa, setPessoa] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [ocupada, setOcupada] = useState(false)
  const [aviso, setAviso] = useState(null)
  const [verSenha, setVerSenha] = useState(false)

  async function executar(operacao, sucesso) {
    setOcupada(true)
    setAviso(null)
    try {
      await operacao()
      if (sucesso) setAviso({ texto: sucesso })
    } catch (erro) {
      if (erro.status === 401) setPessoa(null)
      setAviso({ erro: true, texto: erro.message })
    } finally {
      setOcupada(false)
    }
  }

  useEffect(() => {
    chamada('/eu').then(setPessoa).catch(erro => {
      if (erro.status !== 401) setAviso({ erro: true, texto: erro.message })
    }).finally(() => setCarregando(false))
  }, [])

  const mensagem = aviso && <p className={aviso.erro ? 'erro' : 'sucesso'} role={aviso.erro ? 'alert' : 'status'}>{aviso.texto}</p>

  if (carregando) return <main className="carregando"><Marca /><p role="status">Carregando o portal…</p></main>

  if (!pessoa) return <main className="entrada">
    <div className="entrada-marca">
      <Marca clara />
      <div className="grafismo" aria-hidden="true"></div>
      <div className="assinatura-entrada"><p>Planeje o semestre. <br />Organize suas matrículas.</p></div>
    </div>
    <div className="entrada-conteudo">
      <fieldset disabled={ocupada} aria-busy={ocupada}>
        <Formulario titulo="Acesse sua conta" principal botao={ocupada ? 'Entrando…' : 'Entrar'} enviar={v => executar(async () => {
          await chamada('/login', 'POST', new URLSearchParams(v))
          setVerSenha(false)
          setPessoa(await chamada('/eu'))
        })}>
          <p className="descricao">Entre com seu usuário acadêmico.</p>
          {mensagem}
          <Campo nome="username" titulo="Usuário" autoComplete="username" />
          <div className="senha"><Campo nome="password" titulo="Senha" tipo={verSenha ? 'text' : 'password'} autoComplete="current-password" />
            <button type="button" className="secundario compacto" aria-pressed={verSenha} onClick={() => setVerSenha(!verSenha)}>
              {verSenha ? 'Ocultar' : 'Mostrar'} senha
            </button></div>
        </Formulario>
      </fieldset>
    </div>
  </main>

  return <>
    <a className="pular" href="#conteudo">Pular para o conteúdo</a>
    <header className="topo">
      <div className="topo-conteudo"><Marca />
        <div className="conta"><div><strong>{pessoa.nome}</strong><small>{rotulos[pessoa.perfil]}</small></div>
          <button disabled={ocupada} className="secundario" onClick={() => executar(async () => {
            await chamada('/logout', 'POST')
            setPessoa(null)
          })}>Sair</button></div>
      </div>
    </header>
    <main className="conteudo" id="conteudo" tabIndex={-1}>
      {mensagem}
      {ocupada && <p className="processando" role="status">Processando…</p>}
      {pessoa.perfil === 'SECRETARIA' ? <Secretaria ocupada={ocupada} executar={executar} /> :
        <AreaAcademica perfil={pessoa.perfil} ocupada={ocupada} executar={executar} />}
    </main>
  </>
}

createRoot(document.getElementById('root')).render(<App />)
