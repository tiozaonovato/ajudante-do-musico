/* ============================================================
   CAVACO.JS — os desenhos no braço do cavaquinho
   ------------------------------------------------------------
   Afinação (da corda mais grave para a mais aguda):
       Ré  Sol  Si  Ré     (D4 G4 B4 D5)

   Como este arquivo funciona:
   Ele NÃO guarda uma lista de digitações decoradas. Ele CALCULA:
   para cada acorde, procura todas as combinações de casas em que
   as quatro notas soadas pertencem ao acorde, e ordena da mais
   fácil para a mais difícil.

   Vantagem: é impossível aparecer um desenho com nota errada,
   porque o desenho nasce das notas do acorde.

   O que você pode ajustar aqui embaixo, sem medo:
   ============================================================ */

const Cavaco = (function () {

  /* ---------- Ajustes ---------- */
  const AFINACAO = [2, 7, 11, 2];   // Ré Sol Si Ré, em números de nota
  const NOMES_CORDAS = ['Ré', 'Sol', 'Si', 'Ré'];
  const CASA_MAXIMA = 12;           // até onde procurar no braço
  const ABERTURA_MAXIMA = 4;        // alcance da mão: casas de distância
  const EXIGIR_TODAS_NOTAS = false; // permitir omitir a fundamental (ver abaixo)
  const MAX_RESULTADOS = 40;        // quantas variações mostrar no máximo

  /* ---------- O problema das 5 notas em 4 cordas ----------
     Acordes como G7(b9) têm CINCO notas (Sol Si Ré Fá Sol#).
     O cavaquinho tem QUATRO cordas. É impossível tocar as cinco
     ao mesmo tempo. Não é bug: é o instrumento.

     A solução usual em instrumento de poucas cordas é omitir a
     QUINTA, que é a nota que menos define a cor do acorde.
     Ficam fundamental, terça, sétima e a tensão (a nona menor),
     justamente as notas que caracterizam o acorde.

     Isso aparece na tela marcado como "5ª omitida".
     Se preferir outra omissão, mude ORDEM_DE_OMISSAO abaixo.
     -------------------------------------------------------- */
  const ORDEM_DE_OMISSAO = [2, 4, 1]; // posições em TIPOS.intervalos: quinta, nona, terça

  /* ---------- Utilidades ---------- */

  // Nota que soa numa corda, dada a casa (0 = corda solta).
  function notaNaCorda(corda, casa) {
    return (AFINACAO[corda] + casa) % 12;
  }

  // Menor casa pressionada (ignora cordas soltas). Serve para saber
  // em que região do braço a posição está.
  function casaBase(casas) {
    const presas = casas.filter(c => c > 0);
    return presas.length ? Math.min(...presas) : 0;
  }

  function nomeRegiao(casas) {
    const base = casaBase(casas);
    if (base === 0) return 'posição aberta';
    return base + 'ª casa';
  }

  /* ---------- O gerador de posições ---------- */
  /*
     notasDoAcorde: lista de números de nota, ex. Dó maior = [0, 4, 7]
     Devolve uma lista de posições. Cada posição tem:
       casas      -> [casa na corda Ré, Sol, Si, Ré]
       notas      -> notas que soam, na mesma ordem
       regiao     -> "posição aberta", "5ª casa"...
       dificuldade-> número usado só para ordenar
       completa   -> true se contém todas as notas do acorde
  */
  function gerarPosicoes(notasDoAcorde, omitidas, intervalos) {
    const alvo = new Set(notasDoAcorde);
    const listaOmitidas = omitidas || [];
    // Intervalos do tipo (ex.: A7 = [0,4,7,10]). Servem para achar a
    // setima quando a forma omite a fundamental. Sem eles, nao da para
    // saber qual nota e a que define a cor do acorde.
    const listaIntervalos = intervalos || [];
    const opcoesPorCorda = [];

    for (let corda = 0; corda < 4; corda++) {
      const opcoes = [];
      for (let casa = 0; casa <= CASA_MAXIMA; casa++) {
        if (alvo.has(notaNaCorda(corda, casa))) opcoes.push(casa);
      }
      // Se uma corda não tiver nenhuma nota do acorde no alcance,
      // ela fica de fora (será abafada). Guardamos -1 para isso.
      opcoesPorCorda.push(opcoes.length ? opcoes : [-1]);
    }

    const resultados = [];

    function combinar(corda, casas) {
      if (corda === 4) {
        const tocando = casas.filter(c => c >= 0);
        if (tocando.length < 3) return;              // precisa de pelo menos 3 cordas

        const presas = casas.filter(c => c > 0);
        const abertura = presas.length
          ? Math.max(...presas) - Math.min(...presas)
          : 0;
        if (abertura > ABERTURA_MAXIMA) return;      // mão não alcança

        const notasSoando = casas.map((casa, i) =>
          casa < 0 ? null : notaNaCorda(i, casa));

        const presentes = new Set(notasSoando.filter(n => n !== null));
        const completa = notasDoAcorde.every(n => presentes.has(n));
        if (EXIGIR_TODAS_NOTAS && !completa) return;

        /* ------------------------------------------------------------
           FORMAS SEM A FUNDAMENTAL (o A7 na 2a casa: 2-0-2-2)
           ------------------------------------------------------------
           Voce descreveu uma forma real do cavaco: 4a corda na casa 2,
           3a solta, 1a e 2a na casa 2. Soam Mi Sol Do# Mi. Todas sao
           notas do A7, mas falta o La (a fundamental).

           Isso NAO e erro: no samba o baixo fica com o violao ou o
           surdo, e o cavaco toca essa forma o tempo todo. O site ja
           omitia nota em acordes de 5 notas; recusar quando a omissao
           era uma escolha musical legitima era incoerencia minha.

           Mas nao basta deixar entrar qualquer coisa. Sem a
           fundamental, um desenho pode soar como OUTRO acorde. Por
           isso exigimos as notas que definem a cor:
             - a TERCA (diz se e maior ou menor);
             - a SETIMA, quando o acorde tem setima (diz se e dominante,
               maior com setima, etc.).
           E pelo menos 3 notas distintas, para nao virar um intervalo.
           Assim 2-0-2-2 entra (tem Do# e Sol), mas uma forma que so
           tenha Mi e Sol nao entra: isso nao identifica um A7.
           ------------------------------------------------------------ */
        const temFundamental = presentes.has(notasDoAcorde[0]);
        if (!completa) {
          /* NO MAXIMO UMA NOTA FALTANDO, no total.
             Contamos as que faltam DE VERDADE neste desenho, nao as
             declaradas em listaOmitidas: na primeira tentativa de um
             acorde de 5 notas essa lista vem vazia, e uma forma podia
             perder a fundamental E a quinta ao mesmo tempo. Foi o que
             aconteceu com o C9: 29 de 40 posicoes sem Do E sem Sol. */
          const indicesFaltando = notasDoAcorde
            .map((n, i) => presentes.has(n) ? -1 : i)
            .filter(i => i >= 0);
          if (indicesFaltando.length > 1 || listaOmitidas.length >= 1) return;

          /* QUE NOTA PODE FALTAR
             Duas omissoes sao legitimas, e cada uma tem sua condicao:

             a) A QUINTA — a nota que menos define a cor. Vale mesmo
                com a fundamental presente. Antes eu recusava qualquer
                forma incompleta que tivesse a fundamental, e isso
                escondia desenhos faceis: o D#7sus4 1-1-2-1 (abertura
                1!) so perde a quinta e era descartado.

             b) A FUNDAMENTAL — as formas rootless do cavaco (o A7
                2-0-2-2 que voce descreveu). Aqui a cor TEM que estar:
                terca (ou quarta, nos sus) e setima quando houver.

             Nunca a terca nem a setima: sem elas o desenho vira outra
             coisa. E nunca duas notas ao mesmo tempo. */
          const idxFalta = indicesFaltando[0];
          const intervaloFaltando = listaIntervalos[idxFalta];
          const faltaQuinta = intervaloFaltando === 7;
          const faltaFundamental = idxFalta === 0;
          if (!faltaQuinta && !faltaFundamental) return;

          if (faltaFundamental) {
            const posTerca = listaIntervalos.findIndex(v => v === 3 || v === 4);
            const posQuarta = listaIntervalos.findIndex(v => v === 5);
            const posCor = posTerca >= 0 ? posTerca : posQuarta;
            if (posCor < 0 || !presentes.has(notasDoAcorde[posCor])) return;
            const posSetima = listaIntervalos.findIndex(v => v === 10 || v === 11 || v === 9);
            if (posSetima > 0 && !presentes.has(notasDoAcorde[posSetima])) return;
          }
          if (presentes.size < 3) return;
        }

        // Dificuldade: quanto mais casas presas, mais longe da mão
        // e mais agudo, mais difícil.
        /* A nota mais grave que soa define se é posição fundamental
           ou inversão. Inversões são válidas, mas devem aparecer
           DEPOIS das fundamentais na lista: quem clica no primeiro
           desenho espera ouvir o acorde "no lugar", não B7/D#.
           Penalidade forte (+8) garante essa ordem. */
        const notaMaisGrave = notasSoando.find(n => n !== null);
        const ehInversao = notaMaisGrave !== null && notaMaisGrave !== notasDoAcorde[0];

        const dificuldade =
          presas.length * 3 +
          abertura * 2 +
          casaBase(casas) * 0.6 +
          (casas.includes(-1) ? 4 : 0) +
          (temFundamental ? 0 : 3) +
          (ehInversao ? 8 : 0);

        /* O que falta neste desenho, declarado. Em acordes de 5 notas
           a omissao ja vem pronta em listaOmitidas (a quinta). Nas
           formas sem fundamental, calculamos aqui: e a fundamental.
           A tela usa isto para escrever o aviso, e os testes exigem
           que toda omissao esteja declarada. */
        const faltando = notasDoAcorde.filter(n => !presentes.has(n));
        const nomesFaltando = faltando.map(n => {
          const pos = notasDoAcorde.indexOf(n);
          const intervalo = listaIntervalos[pos];
          return NOMES_INTERVALO[intervalo] || 'nota';
        });
        const declaradas = listaOmitidas.length
          ? listaOmitidas.slice()
          : nomesFaltando;

        resultados.push({
          casas: casas.slice(),
          notas: notasSoando,
          regiao: nomeRegiao(casas),
          dificuldade,
          completa,
          temFundamental,
          omitidas: declaradas,
          semFundamental: !temFundamental,
          baixoEhFundamental: notasSoando.find(n => n !== null) === notasDoAcorde[0]
        });
        return;
      }
      for (const casa of opcoesPorCorda[corda]) {
        casas.push(casa);
        combinar(corda + 1, casas);
        casas.pop();
      }
    }

    combinar(0, []);

    /* Ordena em tres andares:
         1o) todas as posicoes COMPLETAS com a FUNDAMENTAL no baixo,
             da mais facil para a mais dificil;
         2o) completas que sao inversoes (fundamental presente mas
             nao e o baixo), da mais facil para a mais dificil;
         3o) formas SEM A FUNDAMENTAL (ex.: A7 na 2a casa: 2-0-2-2),
             da mais facil para a mais dificil.
       Quem clica no primeiro desenho espera ouvir o acorde "no lugar",
       nao B7/D# nem uma forma incompleta. O andar vem antes da
       dificuldade, sempre. */
    resultados.sort((a, b) => {
      const ordemA = a.baixoEhFundamental ? 0 : (a.semFundamental ? 2 : 1);
      const ordemB = b.baixoEhFundamental ? 0 : (b.semFundamental ? 2 : 1);
      if (ordemA !== ordemB) return ordemA - ordemB;
      if (a.dificuldade !== b.dificuldade) return a.dificuldade - b.dificuldade;
      return casaBase(a.casas) - casaBase(b.casas);
    });

    // Remove duplicatas de desenho (mesmas casas).
    const vistos = new Set();
    const unicos = [];
    for (const p of resultados) {
      const chave = p.casas.join(',');
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      unicos.push(p);
    }

    return unicos.slice(0, MAX_RESULTADOS);
  }

  /* ---------- Nomes das notas que foram omitidas ---------- */
  const NOMES_INTERVALO = {
    0: 'fundamental', 1: '9ª menor', 2: '9ª', 3: '3ª menor', 4: '3ª maior',
    5: '4ª', 6: '5ª diminuta', 7: '5ª', 8: '5ª aumentada', 9: '6ª',
    10: '7ª menor', 11: '7ª maior', 14: '9ª'
  };

  /* ---------- Cache ---------- */
  // Gerar é rápido, mas guardar evita recalcular toda hora.
  const cache = {};

  function posicoes(indice, tipo) {
    const chave = indice + '|' + tipo;
    if (cache[chave]) return cache[chave];

    const intervalos = Harmonia.TIPOS[tipo].intervalos;
    const todas = Harmonia.notasDoAcorde(indice, tipo);

    /* QUAL NOTA OMITIR NUM ACORDE DE 5+ NOTAS
       ---------------------------------------------------------
       A QUINTA, sempre. E a nota que menos define a cor do acorde;
       sem ela o desenho continua sendo aquele acorde.

       Escolhemos pelo INTERVALO (valor 7), nunca pela posicao na
       lista. Isto importa: os tipos nao guardam os intervalos na
       mesma ordem. Em 7#9 eles vem [0,4,7,10,3] — a posicao 4 e a
       NONA ALTERADA, que e justamente a cor do acorde, e a posicao 1
       e a TERCA. Usar indices fixos fazia o C7(#9) omitir a terca:
       o desenho deixava de ser um C7(#9) e ninguem percebia.

       Trocar a omissao para conseguir a fundamental no baixo NAO
       vale: seria sacrificar a identidade do acorde por conforto de
       ordem na lista. Nesses casos a fundamental soa em outra corda
       (o desenho e uma inversao) e pronto — melhor isso que um
       acorde sem terca. */
    let lista = [];
    if (todas.length > 4) {
      const idxQuinta = intervalos.findIndex(v => v === 7);
      if (idxQuinta > 0) {
        const reduzidas = todas.filter((_, i) => i !== idxQuinta);
        lista = gerarPosicoes(reduzidas, [NOMES_INTERVALO[7]],
                              intervalos.filter((_, i) => i !== idxQuinta));
      }
      /* Sem quinta no acorde (raro): tenta a nona natural, que tambem
         nao define a cor. Nunca a terca nem a setima. */
      if (!lista.length) {
        const idxNono = intervalos.findIndex(v => v === 14 || v === 2);
        if (idxNono > 0) {
          const reduzidas = todas.filter((_, i) => i !== idxNono);
          lista = gerarPosicoes(reduzidas, [NOMES_INTERVALO[intervalos[idxNono]] || 'nona'],
                                intervalos.filter((_, i) => i !== idxNono));
        }
      }
    }
    if (!lista.length) lista = gerarPosicoes(todas, [], intervalos);

    cache[chave] = lista;
    return lista;
  }

  function principal(indice, tipo) {
    const lista = posicoes(indice, tipo);
    return lista.length ? lista[0] : null;
  }

  /* ---------- Desenho em texto (usado nos testes) ---------- */
  function comoTexto(casas) {
    return casas.map(c => (c < 0 ? 'x' : c)).join('-');
  }

  return {
    AFINACAO, NOMES_CORDAS, CASA_MAXIMA, ABERTURA_MAXIMA,
    notaNaCorda, casaBase, nomeRegiao,
    gerarPosicoes, posicoes, principal, comoTexto
  };
})();
