package br.edu.lab03;

import java.security.Principal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
class Matriculas {
    private final MongoTemplate mongo;
    private final PasswordEncoder encoder;

    Matriculas(MongoTemplate mongo, PasswordEncoder encoder) {
        this.mongo = mongo;
        this.encoder = encoder;
    }

    record Cadastro(String id, String nome, String senha, Perfil perfil) {}
    record Calendario(String id, Instant inicio, Instant fim, List<String> disciplinas) {}
    record Pedido(String disciplina, Tipo tipo) {}
    record Pessoa(String id, String nome, Perfil perfil) {}
    record DisciplinaVisivel(Disciplina disciplina, Situacao situacao, long ocupadas) {}
    record PainelAluno(boolean aberto, List<DisciplinaVisivel> ofertas, List<Matricula> matriculas) {}

    @GetMapping("/csrf")
    CsrfToken csrf(CsrfToken token) {
        return token;
    }

    @GetMapping("/eu")
    Pessoa eu(Principal principal) {
        return pessoa(usuario(principal.getName()));
    }

    @GetMapping("/semestres")
    List<String> semestres() {
        return registro().semestres.stream().map(s -> s.id).sorted(java.util.Comparator.reverseOrder()).toList();
    }

    @GetMapping("/secretaria")
    Map<String, Object> secretaria() {
        var dados = registro();
        return Map.of("cursos", dados.cursos, "disciplinas", dados.disciplinas,
            "semestres", dados.semestres, "usuarios", mongo.findAll(Usuario.class).stream().map(this::pessoa).toList());
    }

    @PutMapping("/secretaria/usuarios")
    Pessoa salvarUsuario(@RequestBody Cadastro cadastro) {
        validarId(cadastro.id());
        exigir(cadastro.perfil() == Perfil.ALUNO || cadastro.perfil() == Perfil.PROFESSOR,
            "Selecione aluno ou professor.");
        exigir(texto(cadastro.nome()), "Informe o nome.");
        var atual = mongo.findById(cadastro.id(), Usuario.class);
        exigir(atual == null || atual.perfil() == cadastro.perfil(), "O perfil do usuário é fixo.");
        var novaSenha = texto(cadastro.senha());
        exigir(atual != null || novaSenha, "Informe a senha.");
        exigir(!novaSenha || (cadastro.senha().length() >= 8
            && cadastro.senha().getBytes(java.nio.charset.StandardCharsets.UTF_8).length <= 72),
            "A senha deve ter ao menos 8 caracteres e até 72 bytes.");
        var senha = novaSenha ? encoder.encode(cadastro.senha()) : atual.senha();
        var usuario = new Usuario(cadastro.id(), cadastro.nome().strip(), senha, cadastro.perfil());
        if (atual == null) {
            mongo.insert(usuario);
        } else {
            mongo.save(usuario);
        }
        return pessoa(usuario);
    }

    @PutMapping("/secretaria/cursos")
    void salvarCurso(@RequestBody Curso curso) {
        validarId(curso.id());
        exigir(texto(curso.nome()) && curso.creditos() > 0, "Informe o nome e os créditos do curso.");
        var dados = registro();
        dados.cursos.removeIf(c -> c.id().equals(curso.id()));
        dados.cursos.add(curso);
        mongo.save(dados);
    }

    @PutMapping("/secretaria/disciplinas")
    void salvarDisciplina(@RequestBody Disciplina disciplina) {
        validarId(disciplina.id());
        exigir(texto(disciplina.nome()), "Informe o nome da disciplina.");
        var professor = usuario(disciplina.professor());
        exigir(professor.perfil() == Perfil.PROFESSOR, "Selecione um professor.");
        var dados = registro();
        exigir(dados.cursos.stream().anyMatch(c -> c.id().equals(disciplina.curso())), "Selecione um curso.");
        dados.disciplinas.removeIf(d -> d.id().equals(disciplina.id()));
        dados.disciplinas.add(disciplina);
        mongo.save(dados);
    }

    @PutMapping("/secretaria/semestres")
    void salvarSemestre(@RequestBody Calendario calendario) {
        validarId(calendario.id());
        exigir(calendario.inicio() != null && calendario.fim() != null
            && calendario.inicio().isBefore(calendario.fim()), "Informe um período válido.");
        exigir(calendario.disciplinas() != null && !calendario.disciplinas().isEmpty(), "Selecione as disciplinas da oferta.");
        var dados = registro();
        var semestre = dados.semestres.stream().filter(s -> s.id.equals(calendario.id())).findFirst().orElseGet(Semestre::new);
        exigir(!semestre.encerrado, "O semestre foi encerrado.");
        exigir(semestre.matriculas.stream().allMatch(m -> calendario.disciplinas().contains(m.disciplina())),
            "Mantenha as disciplinas que já têm matrículas.");
        var ofertas = calendario.disciplinas().stream().distinct().map(id -> {
            disciplina(dados, id);
            return new Oferta(id, Situacao.PREVISTA);
        }).toList();
        if (semestre.id == null) dados.semestres.add(semestre);
        semestre.id = calendario.id();
        semestre.inicio = calendario.inicio();
        semestre.fim = calendario.fim();
        semestre.ofertas = new java.util.ArrayList<>(ofertas);
        mongo.save(dados);
    }

    @PostMapping("/secretaria/semestres/{id}/encerrar")
    void encerrar(@PathVariable String id) {
        var dados = registro();
        var semestre = semestre(dados, id);
        if (semestre.encerrado) return;
        exigir(!Instant.now().isBefore(semestre.fim), "O período de matrícula ainda não terminou.");
        finalizar(semestre);
        mongo.save(dados);
    }

    @Scheduled(initialDelay = 30000, fixedDelay = 30000)
    void encerrarPeriodosVencidos() {
        var dados = registro();
        if (dados == null) return;
        var agora = Instant.now();
        var vencidos = dados.semestres.stream()
            .filter(s -> !s.encerrado && !agora.isBefore(s.fim)).toList();
        if (vencidos.isEmpty()) return;
        vencidos.forEach(this::finalizar);
        try {
            mongo.save(dados);
        } catch (OptimisticLockingFailureException concorrencia) {
            // A próxima execução relê o calendário e as matrículas.
        }
    }

    private void finalizar(Semestre semestre) {
        semestre.ofertas.replaceAll(o -> new Oferta(o.disciplina(),
            ocupadas(semestre, o.disciplina()) >= 3 ? Situacao.ATIVA : Situacao.CANCELADA));
        semestre.encerrado = true;
        var canceladas = semestre.ofertas.stream().filter(o -> o.situacao() == Situacao.CANCELADA)
            .map(Oferta::disciplina).toList();
        var afetados = semestre.matriculas.stream().filter(m -> canceladas.contains(m.disciplina()))
            .map(Matricula::aluno).distinct().toList();
        semestre.matriculas.removeIf(m -> canceladas.contains(m.disciplina()));
        afetados.forEach(aluno -> notificarCobranca(semestre, aluno));
    }

    @GetMapping("/aluno/{id}")
    PainelAluno aluno(@PathVariable String id, Principal principal) {
        var dados = registro();
        var semestre = semestre(dados, id);
        var ofertas = semestre.ofertas.stream().map(o -> new DisciplinaVisivel(
            disciplina(dados, o.disciplina()), o.situacao(), ocupadas(semestre, o.disciplina()))).toList();
        return new PainelAluno(semestre.aberto(Instant.now()), ofertas, inscricoes(semestre, principal.getName()));
    }

    @PostMapping("/aluno/{id}/matriculas")
    void matricular(@PathVariable String id, @RequestBody Pedido pedido, Principal principal) {
        var dados = registro();
        var semestre = semestre(dados, id);
        var aluno = principal.getName();
        exigir(semestre.aberto(Instant.now()), "O período de matrícula está fechado.");
        exigir(pedido.tipo() != null, "Selecione o tipo de matrícula.");
        exigir(semestre.ofertas.stream().anyMatch(o -> o.disciplina().equals(pedido.disciplina())),
            "A disciplina não está ofertada neste semestre.");
        var inscricoes = inscricoes(semestre, aluno);
        exigir(inscricoes.stream().noneMatch(m -> m.disciplina().equals(pedido.disciplina())),
            "Você já está matriculado nesta disciplina.");
        exigir(ocupadas(semestre, pedido.disciplina()) < 60, "A disciplina está lotada.");
        var limite = pedido.tipo() == Tipo.OBRIGATORIA ? 4 : 2;
        exigir(inscricoes.stream().filter(m -> m.tipo() == pedido.tipo()).count() < limite,
            "Limite de matrículas atingido para este tipo.");
        semestre.matriculas.add(new Matricula(aluno, pedido.disciplina(), pedido.tipo()));
        notificarCobranca(semestre, aluno);
        mongo.save(dados);
    }

    @DeleteMapping("/aluno/{id}/matriculas/{disciplina}")
    void cancelar(@PathVariable String id, @PathVariable String disciplina, Principal principal) {
        var dados = registro();
        var semestre = semestre(dados, id);
        exigir(semestre.aberto(Instant.now()), "O período de matrícula está fechado.");
        var aluno = principal.getName();
        if (semestre.matriculas.removeIf(m -> m.aluno().equals(aluno) && m.disciplina().equals(disciplina))) {
            notificarCobranca(semestre, aluno);
            mongo.save(dados);
        }
    }

    record Turma(Disciplina disciplina, Situacao situacao, List<Pessoa> alunos) {}

    @GetMapping("/professor/{id}")
    List<Turma> turmas(@PathVariable String id, Principal principal) {
        var dados = registro();
        var semestre = semestre(dados, id);
        var nomes = mongo.findAll(Usuario.class).stream().collect(
            java.util.stream.Collectors.toMap(Usuario::id, this::pessoa));
        return semestre.ofertas.stream()
            .filter(o -> disciplina(dados, o.disciplina()).professor().equals(principal.getName()))
            .map(o -> new Turma(disciplina(dados, o.disciplina()), o.situacao(),
                semestre.matriculas.stream().filter(m -> m.disciplina().equals(o.disciplina()))
                    .map(m -> nomes.get(m.aluno())).filter(Objects::nonNull).toList())).toList();
    }

    private void notificarCobranca(Semestre semestre, String aluno) {
        // Caixa de entrada do simulador, por aluno e semestre.
        semestre.cobrancas.removeIf(c -> c.aluno().equals(aluno));
        semestre.cobrancas.add(new Cobranca(aluno, inscricoes(semestre, aluno), Instant.now()));
    }

    private List<Matricula> inscricoes(Semestre semestre, String aluno) {
        return semestre.matriculas.stream().filter(m -> m.aluno().equals(aluno)).toList();
    }

    private long ocupadas(Semestre semestre, String id) {
        return semestre.matriculas.stream().filter(m -> m.disciplina().equals(id)).count();
    }

    private RegistroAcademico registro() {
        return mongo.findById("universidade", RegistroAcademico.class);
    }

    private Semestre semestre(RegistroAcademico dados, String id) {
        return dados.semestres.stream().filter(s -> s.id.equals(id)).findFirst().orElseThrow(() ->
            new ResponseStatusException(HttpStatus.NOT_FOUND, "Semestre não encontrado."));
    }

    private Disciplina disciplina(RegistroAcademico dados, String id) {
        return dados.disciplinas.stream().filter(d -> d.id().equals(id)).findFirst().orElseThrow(() ->
            new ResponseStatusException(HttpStatus.NOT_FOUND, "Disciplina não encontrada."));
    }

    private Usuario usuario(String id) {
        exigir(texto(id), "Informe o usuário.");
        var usuario = mongo.findById(id, Usuario.class);
        if (usuario == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuário não encontrado.");
        return usuario;
    }

    private Pessoa pessoa(Usuario usuario) {
        return new Pessoa(usuario.id(), usuario.nome(), usuario.perfil());
    }

    private boolean texto(String valor) {
        return valor != null && !valor.isBlank();
    }

    private void validarId(String id) {
        exigir(id != null && id.matches("[a-z0-9][a-z0-9._-]{0,39}"),
            "Use um identificador de até 40 caracteres com letras minúsculas, números, ponto, hífen ou sublinhado.");
    }

    private void exigir(boolean condicao, String mensagem) {
        if (!condicao) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
    }

    @ExceptionHandler(ResponseStatusException.class)
    org.springframework.http.ResponseEntity<Map<String, String>> regra(ResponseStatusException erro) {
        return org.springframework.http.ResponseEntity.status(erro.getStatusCode()).body(Map.of("mensagem", erro.getReason()));
    }

    @ExceptionHandler({OptimisticLockingFailureException.class, DuplicateKeyException.class})
    @ResponseStatus(HttpStatus.CONFLICT)
    Map<String, String> conflito() {
        return Map.of("mensagem", "Houve uma alteração simultânea. Atualize o painel e tente novamente.");
    }
}
