export interface MinigameQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  feedbackSuccess: string;
  feedbackError: string;
}

export interface RoomMinigameSpec {
  roomId: number;
  periodRange?: string;
  badge: string;
  title: string;
  instructions: string;
  question: MinigameQuestion;
}

export class MinigameFactory {
  public static createForRoom(roomIndex: number): RoomMinigameSpec {
    const specs: RoomMinigameSpec[] = [
      {
        roomId: 1,
        periodRange: 'Antes de 1950',
        badge: 'PORTA 1 - PRIMORDIOS (ANTES DE 1950)',
        title: 'Decodificador de Limiar (McCulloch-Pitts)',
        instructions:
          'Entradas x1 = 1 e x2 = 1 com pesos w1 = 1, w2 = 1. O neuronio dispara se a soma for >= limiar 2.',
        question: {
          prompt: 'Qual a saida binaria do neuronio quando x1 = 1, x2 = 1 e o limiar e 2?',
          options: ['0 (nao dispara)', '1 (dispara)', '-1 (erro logico)'],
          correctIndex: 1,
          feedbackSuccess: 'Soma = 2 >= 2: neuronio disparou (1)! Porta 1 liberada.',
          feedbackError: 'Com soma 2 e limiar 2, o neuronio atinge o limiar e dispara (1).',
        },
      },
      {
        roomId: 2,
        periodRange: '1950-1970',
        badge: 'PORTA 2 - FUNDACAO (1950-1970)',
        title: 'Avaliacao de Custo f(n) = g(n) + h(n)',
        instructions:
          'Um no tem custo real do inicio g(n) = 4 e estimativa heuristica ate o objetivo h(n) = 3.',
        question: {
          prompt: 'Qual e o valor de avaliacao f(n) nesse no do algoritmo A*?',
          options: ['1', '7', '12'],
          correctIndex: 1,
          feedbackSuccess: 'f(n) = g(n) + h(n) = 4 + 3 = 7! Porta 2 liberada.',
          feedbackError: 'Lembre-se da formula do A*: f(n) = g(n) + h(n).',
        },
      },
      {
        roomId: 3,
        periodRange: '1970-1990',
        badge: 'PORTA 3 - EXPANSAO (1970-1990)',
        title: 'Ajuste de Pesos via Backpropagation',
        instructions:
          'Redes MLP ajustam pesos propagando o erro da camada de saida para as camadas anteriores.',
        question: {
          prompt: 'Qual tecnica tornou viavel treinar redes multicamadas ajustando pesos pelo gradiente?',
          options: ['Backpropagation', 'Ordenacao Bubble Sort', 'Compressao ZIP'],
          correctIndex: 0,
          feedbackSuccess: 'Backpropagation ajusta os pesos com base no erro! Porta 3 liberada.',
          feedbackError: 'O ajuste de pesos pelo erro em redes multicamadas e feito pelo Backpropagation.',
        },
      },
      {
        roomId: 4,
        periodRange: '1990-2010',
        badge: 'PORTA 4 - INTERNET E DADOS (1990-2010)',
        title: 'Classificacao Estatistica e PLN em Portugues',
        instructions:
          'Entre 1990 e 2010 cresceram os corpora textuais e modelos de classificacao estatistica.',
        question: {
          prompt: 'Qual iniciativa brasileira na USP Sao Carlos criou recursos para o portugues e o PLN?',
          options: ['NILC', 'ENIAC-BR', 'ARPANET-SP'],
          correctIndex: 0,
          feedbackSuccess: 'NILC (Nucleo Interinstitucional de Linguistica Computacional) confirmado! Porta 4 liberada.',
          feedbackError: 'O centro de referencia em processamento do portugues na USP Sao Carlos e o NILC.',
        },
      },
      {
        roomId: 5,
        periodRange: '2010-Presente',
        badge: 'PORTA 5 - ERA DIGITAL E IA (2010-PRESENTE)',
        title: 'Complexidade da Self-Attention',
        instructions:
          'Na Self-Attention, cada token de uma sequencia de tamanho n compara atencao com os demais.',
        question: {
          prompt: 'Qual e a ordem assintotica da matriz de atencao em uma sequencia de comprimento n?',
          options: ['O(1)', 'O(n^2)', 'O(log n)'],
          correctIndex: 1,
          feedbackSuccess: 'Comparacoes par a par entre n tokens resultam em O(n^2)! Porta 5 liberada.',
          feedbackError: 'Cada um dos n tokens interage com n tokens, gerando complexidade O(n^2).',
        },
      },
      {
        roomId: 6,
        periodRange: 'Sintese Brasil',
        badge: 'PORTA 6 - ESPECIAL BRASIL',
        title: 'Infraestrutura e IA no Brasil',
        instructions:
          'Do Patinho Feio (USP, 1972) aos projetos atuais de computacao cientifica e modelos em portugues.',
        question: {
          prompt: 'Qual supercomputador brasileiro opera no LNCC em apoio a ciencia e pesquisa avancada?',
          options: ['Santos Dumont', 'Deep Blue II', 'Colossus BR'],
          correctIndex: 0,
          feedbackSuccess: 'Supercomputador Santos Dumont (LNCC) confirmado! Jornada concluida!',
          feedbackError: 'O supercomputador de referencia do LNCC no Brasil e o Santos Dumont.',
        },
      },
    ];

    const safeIdx = Math.max(0, Math.min(specs.length - 1, roomIndex));
    return specs[safeIdx];
  }
}
