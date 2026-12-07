import { NpcCharacter, RoomData } from './GameTypes';

export class MuseumCatalog {
  public static createExteriorNpc(): NpcCharacter {
    return {
      name: 'Guia Gui',
      role: 'Anfitrião do Sítio da IA',
      x: 7.4,
      y: 6.4,
      hair: '#78350f',
      hairStyle: 'parted',
      outfit: 'scarf',
      shirt: '#15803d',
      acc: '#facc15',
      eyeColor: '#1e3a8a',
      glasses: false,
      completed: false,
      completedText: 'Siga para a casa ou aproveite o sítio.',
      conversation: [
        {
          npc: 'E aí, tranquilo? Eu sou o Gui. Aqui fora você pode explorar o sítio ou entrar na casa para percorrer as eras da IA e o desafio no parkour.',
          choices: [{ label: 'Entendi, bora!', next: -1 }]
        }
      ]
    };
  }

  public static createRooms(): RoomData[] {
    return [
      {
        id: 1,
        era: 'Era 1 - Antes de 1950',
        periodRange: 'Primórdios da Computação (antes de 1950)',
        title: 'Primórdios da Lógica e Cálculo',
        artifact: 'Neuronio de McCulloch-Pitts (1943)',
        globalHighlight: 'Lógica booleana, Máquina de Turing (1936) e neurônio McCulloch-Pitts (1943)',
        brazilHighlight: 'Bases matemáticas, engenharia e formação científica inicial no Brasil',
        sourceRef: 'McCulloch & Pitts (1943); Turing (1936)',
        carpetColor: '#2563eb',
        npc: {
          name: 'Prof. Boole & Turing',
          role: 'Guardião dos Primórdios (antes de 1950)',
          x: 3.4,
          y: 4.5,
          hair: '#475569',
          hairStyle: 'parted',
          outfit: 'vest',
          shirt: '#e2e8f0',
          acc: '#1e3a8a',
          eyeColor: '#1e3a8a',
          glasses: true,
          completed: false,
          completedText: 'Siga para o parkour da Era 1.',
          conversation: [
            {
              npc: 'Bem-vindo à Era 1 (antes de 1950), quando a computação começou a formalizar o cálculo e a lógica antes dos computadores eletrônicos.',
              choices: [{ label: 'Próximo (1/4)', next: 1 }]
            },
            {
              npc: 'No centro desta sala está o objeto de cálculo e lógica simbólica (registros/engrenagens e modelos lógicos binários de 0 e 1).',
              choices: [{ label: 'Próximo (2/4)', next: 2 }]
            },
            {
              npc: 'Ele serviu para executar passos lógicos e matemáticos de forma sistemática e repetível, sem depender apenas de contas manuais.',
              choices: [{ label: 'Próximo (3/4)', next: 3 }]
            },
            {
              npc: 'Agora siga para o parkour desta era: no final dele, vou te fazer uma pergunta ligada a esse objeto central.',
              choices: [{ label: 'Ir para o parkour', next: -1 }]
            }
          ]
        }
      },
      {
        id: 2,
        era: 'Era 2 - 1950 a 1970',
        periodRange: 'Fundação da Computação Moderna (1950-1970)',
        title: 'Fundação da IA e Busca Heurística',
        artifact: 'Grafo do Algoritmo A* (1968)',
        globalHighlight: 'Conferência de Dartmouth (1956), linguagens/sistemas iniciais e busca A* (1968)',
        brazilHighlight: 'Primeiros computadores no Brasil (ex.: Univac-120 no IBGE em 1957) e início acadêmico',
        sourceRef: 'Dartmouth Workshop (1956); Hart, Nilsson & Raphael (1968)',
        carpetColor: '#059669',
        npc: {
          name: 'Dra. Grace & McCarthy',
          role: 'Guardiã de 1950-1970',
          x: 3.4,
          y: 4.5,
          hair: '#991b1b',
          hairStyle: 'bun',
          outfit: 'labcoat',
          shirt: '#0284c7',
          acc: '#059669',
          eyeColor: '#065f46',
          glasses: true,
          completed: false,
          completedText: 'Siga para o parkour da Era 2.',
          conversation: [
            {
              npc: 'Você entrou na Era 2 (1950 a 1970), quando os sistemas computacionais passaram a operar de verdade e a IA ganhou nome em Dartmouth.',
              choices: [{ label: 'Próximo (1/4)', next: 1 }]
            },
            {
              npc: 'No centro desta sala está o núcleo de busca simbólica e estados, que representa problemas como caminhos e decisões a explorar.',
              choices: [{ label: 'Próximo (2/4)', next: 2 }]
            },
            {
              npc: 'Ele serviu para permitir que programas buscassem soluções, jogassem e resolvessem tarefas seguindo regras e heurísticas formais.',
              choices: [{ label: 'Próximo (3/4)', next: 3 }]
            },
            {
              npc: 'Encare o parkour desta era: a pergunta ao final do percurso vai cobrar o funcionamento desse objeto central.',
              choices: [{ label: 'Ir para o parkour', next: -1 }]
            }
          ]
        }
      },
      {
        id: 3,
        era: 'Era 3 - 1970 a 1990',
        periodRange: 'Expansão da Computação (1970-1990)',
        title: 'Sistemas Especialistas e Bases de Regras',
        artifact: 'Patinho Feio (USP 1972) & MLP',
        globalHighlight: 'Microprocessadores, sistemas especialistas, invernos da IA e Backpropagation (1986)',
        brazilHighlight: 'Computador Patinho Feio na USP (1972), políticas de informática e fundação da SBC (1978)',
        sourceRef: 'Rumelhart, Hinton & Williams (1986); História da Computação no Brasil / USP',
        carpetColor: '#d97706',
        npc: {
          name: 'Eng. Hinton & Zuffo',
          role: 'Guardião de 1970-1990',
          x: 3.4,
          y: 4.5,
          hair: '#713f12',
          hairStyle: 'curly',
          outfit: 'vest',
          shirt: '#fef3c7',
          acc: '#b45309',
          eyeColor: '#451a03',
          glasses: false,
          completed: false,
          completedText: 'Siga para o parkour da Era 3.',
          conversation: [
            {
              npc: 'Aqui estamos na Era 3 (1970 a 1990), marcada pela organização do conhecimento humano em estruturas formais e sistemas especialistas.',
              choices: [{ label: 'Próximo (1/4)', next: 1 }]
            },
            {
              npc: 'No centro desta sala está a Base de Conhecimento com regras SE-ENTÃO e motor de inferência, representando o saber de especialistas.',
              choices: [{ label: 'Próximo (2/4)', next: 2 }]
            },
            {
              npc: 'Ela serviu para apoiar diagnósticos, classificações e decisões aplicando regras lógicas sobre fatos conhecidos.',
              choices: [{ label: 'Próximo (3/4)', next: 3 }]
            },
            {
              npc: 'Passe pelo parkour desta era: no final dele, vou testar o que você entendeu sobre essa base de regras no centro da sala.',
              choices: [{ label: 'Ir para o parkour', next: -1 }]
            }
          ]
        }
      },
      {
        id: 4,
        era: 'Era 4 - 1990 a 2010',
        periodRange: 'Internet e Conectividade (1990-2010)',
        title: 'Internet, Aprendizado Estatístico e NILC',
        artifact: 'Corpus NILC (USP Sao Carlos)',
        globalHighlight: 'Expansão da web, modelos estatísticos/SVM e marcos como Deep Blue (1997)',
        brazilHighlight: 'Expansão da internet no Brasil e consolidação do NILC em PLN do português (1993)',
        sourceRef: 'Cortes & Vapnik (1995); NILC / USP São Carlos',
        carpetColor: '#7c3aed',
        npc: {
          name: 'Profa. Maria & Vapnik',
          role: 'Guardiã de 1990-2010',
          x: 3.4,
          y: 4.5,
          hair: '#1e1b4b',
          hairStyle: 'ponytail',
          outfit: 'labcoat',
          shirt: '#7c3aed',
          acc: '#c084fc',
          eyeColor: '#1e3a8a',
          glasses: true,
          completed: false,
          completedText: 'Siga para o parkour da Era 4.',
          conversation: [
            {
              npc: 'Bem-vindo à Era 4 (1990 a 2010), quando o foco avançou para estatística, aprendizado de máquina e maior volume de dados.',
              choices: [{ label: 'Próximo (1/4)', next: 1 }]
            },
            {
              npc: 'No centro desta sala está o modelo estatístico treinado com exemplos, que ajusta fronteiras e padrões a partir de dados.',
              choices: [{ label: 'Próximo (2/4)', next: 2 }]
            },
            {
              npc: 'Ele serviu para classificar textos, reconhecer padrões e generalizar para novos dados sem escrever todas as regras na mão.',
              choices: [{ label: 'Próximo (3/4)', next: 3 }]
            },
            {
              npc: 'Complete o parkour desta era: no final dele, a pergunta será sobre como esse modelo central aprende com os dados.',
              choices: [{ label: 'Ir para o parkour', next: -1 }]
            }
          ]
        }
      },
      {
        id: 5,
        era: 'Era 5 - 2010 ao Presente',
        periodRange: 'Era Digital e Inteligência Artificial (2010-presente)',
        title: 'Deep Learning, Nuvem e Transformers',
        artifact: 'Matriz Self-Attention O(n^2)',
        globalHighlight: 'Deep learning em GPUs/nuvem, Transformers (2017), IA generativa e governança',
        brazilHighlight: 'Pesquisa aplicada em IA, centros de inovação e desafios de dados/regulação no Brasil',
        sourceRef: 'Vaswani et al. (2017); LeCun, Bengio & Hinton (2015)',
        carpetColor: '#0891b2',
        npc: {
          name: 'Dr. Vaswani & Fei-Fei',
          role: 'Guardião de 2010-Presente',
          x: 3.4,
          y: 4.5,
          hair: '#0f172a',
          hairStyle: 'parted',
          outfit: 'scarf',
          shirt: '#0369a1',
          acc: '#38bdf8',
          eyeColor: '#1e293b',
          glasses: false,
          completed: false,
          completedText: 'Siga para o parkour da Era 5.',
          conversation: [
            {
              npc: 'Esta é a Era 5 (2010 ao presente), impulsionada por deep learning, GPUs/nuvem, Transformers e modelos generativos modernos.',
              choices: [{ label: 'Próximo (1/4)', next: 1 }]
            },
            {
              npc: 'No centro desta sala está o núcleo de redes profundas e atenção, que avalia relações entre elementos de uma sequência.',
              choices: [{ label: 'Próximo (2/4)', next: 2 }]
            },
            {
              npc: 'Ele serviu para lidar com contextos complexos, auxiliar em texto, código e análise, e gerar respostas coerentes ao contexto.',
              choices: [{ label: 'Próximo (3/4)', next: 3 }]
            },
            {
              npc: 'Siga para o parkour desta era: no final dele, vou perguntar o que esse núcleo central faz ao gerar uma resposta.',
              choices: [{ label: 'Ir para o parkour', next: -1 }]
            }
          ]
        }
      },
      {
        id: 6,
        era: 'Sala 6 - Especial Brasil',
        periodRange: 'Síntese Histórica e Brasil (Todos os Períodos)',
        title: 'Protagonismo Brasileiro na IA',
        artifact: 'Supercomputador Santos Dumont & LLM Sabia',
        globalHighlight: 'Integração dos 5 períodos históricos com impacto social e tecnológico',
        brazilHighlight: 'IBGE/Univac (1957), Patinho Feio (1972), SBC (1978), NILC, Santos Dumont (LNCC) e Sabiá',
        sourceRef: 'LNCC Santos Dumont; SBC; NILC; Projetos de IA no Brasil',
        carpetColor: '#16a34a',
        npc: {
          name: 'Profa. Helena Brasil',
          role: 'Guardiã da Ciência Nacional',
          x: 3.4,
          y: 4.5,
          hair: '#14532d',
          hairStyle: 'bun',
          outfit: 'overalls',
          shirt: '#facc15',
          acc: '#22c55e',
          eyeColor: '#065f46',
          glasses: false,
          completed: false,
          completedText: 'Conclua o desafio final da Sala 6.',
          conversation: [
            {
              npc: 'Bem-vindo à Sala 6, dedicada à ciência, infraestrutura e modelos de IA no Brasil, como o supercomputador Santos Dumont e o Sabiá.',
              choices: [{ label: 'Próximo (1/2)', next: 1 }]
            },
            {
              npc: 'No centro desta sala está o elo entre pesquisa nacional, língua portuguesa e cultura brasileira para resolver desafios locais.',
              choices: [{ label: 'Concluir', next: -1 }]
            }
          ]
        }
      }
    ];
  }
}
