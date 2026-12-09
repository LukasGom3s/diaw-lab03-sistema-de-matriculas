# Sistema de Matrículas

**DIAW · Laboratório 03 · Engenharia de Software · PUC Minas**

Portal acadêmico para planejar o semestre, realizar matrículas e acompanhar as turmas. A secretaria mantém o catálogo, o aluno gerencia suas inscrições e o professor consulta os inscritos em suas disciplinas.

## Sumário

- [Objetivo e funcionalidades](#objetivo-e-funcionalidades)
- [Histórias de usuário](#histórias-de-usuário)
- [Modelagem](#modelagem)
- [Tecnologias](#tecnologias)
- [Instalação e execução](#instalação-e-execução)
- [Roteiro de apresentação](#roteiro-de-apresentação)

## Objetivo e funcionalidades

- **Secretaria** cadastra e atualiza alunos, professores, cursos com créditos e disciplinas. Escolhe as disciplinas ofertadas e as datas de matrícula de cada semestre.
- **Aluno** consulta a oferta e pode se inscrever em até quatro disciplinas obrigatórias e duas optativas. Pode cancelar as próprias inscrições durante o período.
- **Professor** consulta os inscritos nas turmas das disciplinas sob sua responsabilidade.
- **Sistema** impede duplicidades e matrículas acima de 60 alunos por oferta. O sistema verifica a cada 30 segundos se há prazos vencidos. A secretaria também pode encerrar o período imediatamente após o prazo. O encerramento ativa as ofertas com três ou mais inscritos e cancela as demais, removendo suas inscrições.
- **Cobrança** recebe no simulador um retrato das inscrições do aluno a cada alteração, inclusive quando uma oferta é cancelada. O retrato fica disponível para conferência no painel da secretaria. Cada optativa é tratada como uma inscrição efetiva dentro de sua cota.

## Histórias de usuário

| Perfil | História | Critério de aceitação |
| --- | --- | --- |
| Todos | Como usuário, quero entrar com usuário e senha para acessar minha área. | Credenciais válidas abrem a área do perfil. Credenciais inválidas são rejeitadas. |
| Secretaria | Como integrante da secretaria, quero manter os cadastros para organizar o currículo. | Um curso possui nome e créditos positivos. Cada disciplina referencia um curso e um professor cadastrados. |
| Secretaria | Como integrante da secretaria, quero definir a oferta e o calendário para abrir matrículas no prazo. | O intervalo precisa de início anterior ao fim e ao menos uma disciplina cadastrada. |
| Aluno | Como aluno, quero escolher minhas disciplinas para compor o semestre. | Durante o período, o sistema aceita até quatro obrigatórias e duas optativas, sem duplicar inscrições nem exceder 60 vagas. |
| Aluno | Como aluno, quero cancelar uma matrícula para ajustar minha grade. | Durante o período, o cancelamento remove minha inscrição e libera a vaga. |
| Professor | Como professor, quero consultar os inscritos para preparar minhas aulas. | Vejo apenas turmas associadas ao meu usuário e seus respectivos inscritos. |
| Secretaria | Como integrante da secretaria, quero encerrar o período para confirmar as turmas. | Após o prazo, três inscritos ativam a oferta. Abaixo desse mínimo, a oferta e suas inscrições são canceladas. |
| Cobrança | Como sistema de cobranças, quero receber as inscrições de cada aluno para calcular o semestre. | O simulador registra o conjunto atualizado de inscrições por aluno e semestre, inclusive após cancelamentos. |

## Modelagem

- [Caso de uso, versão inicial](docs/v1/casos-de-uso.svg) · [fonte PlantUML](docs/v1/casos-de-uso.puml)
- [Classes, versão inicial](docs/v1/classes.svg) · [fonte PlantUML](docs/v1/classes.puml)
- [Caso de uso, versão implementada](docs/v2/casos-de-uso.svg) · [fonte PlantUML](docs/v2/casos-de-uso.puml)
- [Classes, versão implementada e arquitetura](docs/v2/modelagem.md)

A versão inicial representa os elementos do domínio. A versão implementada explicita a oferta por semestre, as cotas por aluno e semestre, o encerramento automático ou pela secretaria e a persistência da notificação simulada. Os diagramas podem ser abertos diretamente no GitHub.

## Tecnologias

Java 25, Maven, [Spring Boot 4.0.10](https://spring.io/blog/2026/11/20/spring-boot-4-0-10-available-now/), Spring Security, MongoDB Atlas, React e Vite. As senhas ficam protegidas com BCrypt e a API usa sessão e proteção CSRF.

## Instalação e execução

Pré-requisitos: JDK 25, Maven, Node.js 22.12+ e um banco MongoDB Atlas. No Atlas, crie um usuário de banco com acesso de leitura e escrita à base usada pelo laboratório e autorize o IP da máquina na lista de acesso. Na URI, inclua o nome da base no caminho, por exemplo `/matriculas`.

Em um terminal PowerShell, configure a URI e uma senha inicial para o usuário `secretaria`. A senha é usada na criação da conta e deve ter ao menos oito caracteres.

```powershell
$env:MONGODB_URI = Read-Host 'URI do MongoDB Atlas'
$env:SECRETARIA_PASSWORD = Read-Host 'Senha inicial da secretaria' -MaskInput
cd backend
mvn spring-boot:run
```

Para executar com um MongoDB local, mantenha `MONGODB_URI` sem valor. O padrão é `mongodb://localhost:27017/matriculas`.

Em outro terminal, a partir da raiz do projeto:

```powershell
cd frontend
npm ci
npm run dev
```

Abra [http://localhost:5173](http://localhost:5173). Entre como `secretaria` e use a senha definida na inicialização. Cadastre os outros usuários pelo painel.

### Build

A partir de cada pasta, execute `mvn verify` em `backend` e `npm run build` em `frontend`. O proxy de desenvolvimento encaminha `/api` para a porta 8080 do Spring Boot.

## Roteiro de apresentação

1. Entre como secretaria. Cadastre um curso, um professor, três alunos e duas disciplinas. Associe as duas ao mesmo professor.
2. Crie um semestre com início no passado e fim no futuro. Inclua as duas disciplinas.
3. Entre em cada conta de aluno e matricule os três na primeira disciplina. Matricule apenas um na segunda. Teste cancelar e refazer uma inscrição.
4. Entre como professor e compare os inscritos nas duas turmas.
5. Volte à secretaria, ajuste o fim do mesmo semestre para o passado e encerre o período, se o sistema ainda estiver processando o encerramento. Confira uma oferta ativa, uma cancelada e a atualização na cobrança simulada.
6. Volte ao painel de aluno e confira o bloqueio de novas inscrições e a remoção da matrícula cancelada pelo encerramento.

## Referência

Estrutura adaptada do [template de README da disciplina](https://github.com/joaopauloaramuni/desenvolvimento-e-integracao-de-aplicacoes-web/blob/main/TEMPLATES/template_README.md).
