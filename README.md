# 🎮 NeuroQuest Brasil — A Casa das Eras da Inteligência Artificial

> **Museu Interativo da Computação: Uma Jornada pela Evolução Tecnológica no Mundo e no Brasil**  
> **Faculdade SENAI FATESG** • Bacharelado em Engenharia de Software (6º Período) • Projeto Integrador 2026/2

[![React/TypeScript](https://img.shields.io/badge/React%2FTypeScript-blue
)](https://reactnative.dev/)
[![Java](https://img.shields.io/badge/Java-17-orange?logo=openjdk)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.5-brightgreen?logo=springboot)](https://spring.io/projects/spring-boot)
[![JUnit 5](https://img.shields.io/badge/Testes-JUnit%205%20%2B%20Mockito-red?logo=junit5)](https://junit.org/junit5/)
[![Licença](https://img.shields.io/badge/Acesso-Gratuito%20(Educacional)-10B981)](#)

---

## 📖 Sobre o Projeto

O **NeuroQuest Brasil — A Casa das Eras da Inteligência Artificial** é um **Museu Gamificado** em estilo *cozy pixel-art* 2.5D (inspirado em *Stardew Valley*) que transforma a história da Inteligência Artificial e os conceitos de **Complexidade de Algoritmos (Big-O)** em uma jornada interativa pelo navegador.

Diferente de materiais tradicionais que focam apenas em marcos estrangeiros, o jogo integra o **protagonismo científico brasileiro** em todas as eras históricas e dedica uma **6ª Sala Especial ao Brasil**, registrando o progresso e o desempenho pedagógico em tempo real por meio de uma API REST em Spring Boot.

---

## 🗺️ Jornada e Salas Implementadas

O visitante inicia no **Sítio da Computação** (área externa com lago nadável, computador retrô e o anfitrião *Guia Gui*) e explora **6 Salas Temáticas**, conectadas por **pontes de parkour sobre rios** com física 2.5D e cristais de pontuação (até **1.400 XP** na jornada completa):

| Ambiente | Período Histórico | Guardião & Relíquia | Desafio / Minigame Implementado | Conceito de Complexidade (APA) |
| :--- | :--- | :--- | :--- | :--- |
| **Sala 1: Primórdios da Lógica** | Antes de 1950 | **Prof. Boole & Turing**<br>Neurônio de McCulloch-Pitts (1943) | **Decodificador da Máquina de Turing:** alinhar a fita binária `[ 1 \| 0 \| 1 ]` | Complexidade Linear $O(n)$ e determinismo |
| **Sala 2: Fundação da Computação** | 1950–1970 | **Dra. Grace & McCarthy**<br>Grafo do Algoritmo $A^*$ (1968) | **Labirinto de Busca Heurística $A^*$:** rota ótima em grade $3 \times 3$ em até 4 passos | Redução de espaço de busca ($f(n) = g(n) + h(n)$) |
| **Sala 3: Invernos da IA e MLP** | 1970–1990 | **Eng. Hinton & Zuffo**<br>Patinho Feio (USP 1972) & MLP | **Jogo da Memória Histórico:** associação entre o *Patinho Feio*, MLP e a SBC | Busca por associação e reconhecimento de padrões |
| **Sala 4: Internet, SVM e PLN** | 1990–2010 | **Profa. Maria das Graças**<br>Corpus NILC (USP São Carlos) | **Classificador SVM & NILC:** separação de conceitos de PLN em português vs. ruídos | Hiperplano de margem máxima |
| **Sala 5: Deep Learning e LLMs** | 2010–Presente | **Arquiteto Vaswani**<br>Matriz *Self-Attention* | **Mecanismo de *Self-Attention*:** desambiguação contextual na frase *"O cliente foi ao banco sacar dinheiro"* | Atenção par-a-par $O(n^2)$ |
| **Sala 6: Especial Brasil** | 1957–Presente | **Cientista Santos & Sabiá**<br>Supercomputador Santos Dumont & LLM Sabiá | **Linha do Tempo do Brasil:** ordenação cronológica (`1957 Univac-120` $\to$ `1972 Patinho Feio` $\to$ `2023 Modelo Sabiá`) | Ordenação causal $O(n \log n)$ |

---

## 🏗️ Arquitetura e Tecnologias

O repositório está organizado em dois módulos principais:

```text
PROJETOINTEGRADOR/
├── neuroquest-frontend/        # Jogo 2.5D em React/TypeScript e Web Audio API
│   └── src/main/...(.tsx/.ts)
├── neuroquest-backend/         # API REST de telemetria e Learning Analytics (Spring Boot 3.3.5)
│   ├── src/main/java/...       # Controller, Service, Repository, Model/DTO, CorsConfig e GlobalExceptionHandler
│   └── src/test/java/...       # Testes unitários automatizados (JUnit 5 + Mockito)
└── README.md
```

### Stack Tecnológica
* **Front-end:** React e TypeScript, sintetizador procedural via **Web Audio API 16-bit**, controles híbridos (Desktop `WASD`/Setas/Mouse + Mobile Touch D-Pad).
* **Back-end:** Java 17, Spring Boot 3.3.5, Spring Data JPA, Bean Validation, Banco H2 em memória (`jdbc:h2:mem:neuroquestdb`).
* **Qualidade & Testes:** JUnit 5 e Mockito (`InteracaoServiceTest.java`).
* **UX / IHC:** Projetado com base nas **Heurísticas de Nielsen** (feedback imediato de status, controles multimodais e verificação pedagógica anti-repetição nos diálogos).

---

## 🔌 Endpoints da API REST (Telemetria & Analytics)

A API registra cada sessão anônima (`sessaoId`, em conformidade com a LGPD), sala visitada, acerto em minigames e XP acumulado:

| Método | Endpoint | Descrição | Retorno |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/interacoes` | Registra um evento de telemetria do jogador (com Bean Validation) | `201 Created` |
| `GET` | `/api/v1/interacoes` | Lista todas as interações registradas | `200 OK` |
| `GET` | `/api/v1/interacoes/{id}` | Consulta uma interação específica por `UUID` | `200 OK` / `404 Not Found` |
| `GET` | `/api/v1/interacoes/sessao/{sessaoId}` | Reconstrói a linha do tempo cronológica de uma sessão | `200 OK` |
| `GET` | `/api/v1/interacoes/analytics/resumo` | Retorna métricas agregadas de *Learning Analytics* (sessões únicas, taxa de acerto e contagem por período de `0` a `6`) | `200 OK` |

---

## 🚀 Como Executar o Projeto Localmente

### 1. Pré-requisitos
* **Java JDK 17+** e **Maven 3.8+** (para o back-end)
* Navegador web moderno (Chrome, Edge, Firefox ou Safari)

### 2. Executando o Back-end (Spring Boot)
```bash
# Acesse a pasta do back-end
cd neuroquest-backend

# Execute os testes unitários (JUnit 5 + Mockito)
./mvnw test

# Inicie a API REST (porta padrão 8080)
./mvnw spring-boot:run
```
> O console do banco em memória H2 ficará disponível em `http://localhost:8080/h2-console`.

### 3. Executando o Front-end (Jogo)
```bash
npx expo start --web
---

## 🎮 Controles do Jogo

* **Movimentação:** `W A S D`, `Setas Direcionais`, clique/toque direto no cenário ou D-Pad virtual (mobile).
* **Pular (Pontes de Parkour):** `Espaço` ou botão **Pular**.
* **Interagir / Falar com Guardiões / Abrir Portas:** `E` ou botão **Falar / Usar**.

---

## 👥 Equipe e Orientação Acadêmica

* **Desenvolvedores:** Vitor Inácio Prudente e Guilherme Costa
* **Instituição:** Faculdade SENAI FATESG — Goiânia, GO
* **Disciplinas Integradas:** Análise e Projeto de Algoritmos (APA), Construção de Software II, Teste de Software, Interação Humano-Computador (IHC), Paradigmas de Linguagem de Programação (PLP) e Empreendedorismo.
* **Docentes:** Fernanda Garcia (Coord. Pedagógica), Fabricia Neres Borges (Coord. Técnica) e Carmen Cecilia Centeno (Prof. Líder).
