package br.edu.lab03;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.Version;
import org.springframework.data.mongodb.core.mapping.Document;

enum Perfil { SECRETARIA, PROFESSOR, ALUNO }
enum Tipo { OBRIGATORIA, OPTATIVA }
enum Situacao { PREVISTA, ATIVA, CANCELADA }

@Document("usuarios")
record Usuario(@Id String id, String nome, String senha, Perfil perfil) {}

record Curso(String id, String nome, int creditos) {}
record Disciplina(String id, String curso, String nome, String professor) {}
record Oferta(String disciplina, Situacao situacao) {}
record Matricula(String aluno, String disciplina, Tipo tipo) {}
record Cobranca(String aluno, List<Matricula> disciplinas, Instant atualizadaEm) {}

class Semestre {
    public String id;
    public Instant inicio;
    public Instant fim;
    public boolean encerrado;
    public List<Oferta> ofertas = new ArrayList<>();
    public List<Matricula> matriculas = new ArrayList<>();
    public List<Cobranca> cobrancas = new ArrayList<>();

    boolean aberto(Instant agora) {
        return !encerrado && !agora.isBefore(inicio) && agora.isBefore(fim);
    }
}

@Document("registro_academico")
class RegistroAcademico {
    @Id public String id = "universidade";
    @Version public Long versao;
    public List<Curso> cursos = new ArrayList<>();
    public List<Disciplina> disciplinas = new ArrayList<>();
    public List<Semestre> semestres = new ArrayList<>();
}
