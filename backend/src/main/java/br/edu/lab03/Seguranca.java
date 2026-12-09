package br.edu.lab03;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class Seguranca {
    @Bean
    PasswordEncoder encoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    @Bean
    UserDetailsService usuarios(MongoTemplate mongo) {
        return id -> {
            var usuario = mongo.findById(id, Usuario.class);
            if (usuario == null) throw new UsernameNotFoundException(id);
            return User.withUsername(id).password(usuario.senha()).roles(usuario.perfil().name()).build();
        };
    }

    @Bean
    SecurityFilterChain filtros(HttpSecurity http) throws Exception {
        return http
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/csrf", "/api/login", "/error").permitAll()
                .requestMatchers("/api/secretaria/**").hasRole("SECRETARIA")
                .requestMatchers("/api/aluno/**").hasRole("ALUNO")
                .requestMatchers("/api/professor/**").hasRole("PROFESSOR")
                .anyRequest().authenticated())
            .exceptionHandling(errors -> errors.authenticationEntryPoint((request, response, cause) ->
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED)))
            .formLogin(login -> login.loginProcessingUrl("/api/login")
                .successHandler((request, response, auth) -> response.setStatus(204))
                .failureHandler((request, response, cause) -> response.setStatus(401)))
            .logout(logout -> logout.logoutUrl("/api/logout")
                .logoutSuccessHandler((request, response, auth) -> response.setStatus(204)))
            .build();
    }

    @Bean
    ApplicationRunner preparar(MongoTemplate mongo, PasswordEncoder encoder, Environment env) {
        return args -> {
            try {
                if (mongo.findById("universidade", RegistroAcademico.class) == null) {
                    mongo.insert(new RegistroAcademico());
                }
            } catch (DuplicateKeyException concorrencia) {
                // Outra instância já inicializou o registro.
            }
            var senha = env.getProperty("SECRETARIA_PASSWORD");
            if (senha != null && senha.length() >= 8 && mongo.findById("secretaria", Usuario.class) == null) {
                try {
                    mongo.insert(new Usuario("secretaria", "Secretaria acadêmica", encoder.encode(senha), Perfil.SECRETARIA));
                } catch (DuplicateKeyException concorrencia) {
                    // Outra instância já inicializou a conta.
                }
            }
        };
    }
}
