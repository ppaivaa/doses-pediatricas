# Doses Pediátricas

Calculadora de doses pediátricas por peso, pensada para o iPhone (PWA: funciona offline e pode ser adicionada ao ecrã principal).

**App:** https://ppaivaa.github.io/doses-pediatricas/

## Funcionalidades
- Indica o peso e vê logo o volume por toma de todos os fármacos (dose mínima a máxima).
- Detalhe de cada fármaco: mg por toma e por dia, duração da embalagem, aviso quando a dose máxima limita o cálculo.
- Prescrição pronta a copiar ou partilhar.
- Parâmetros editáveis (dose, divisão, concentração, embalagem, dose máxima) e opção de guardar como padrão no dispositivo.
- Cálculo livre para qualquer outro fármaco.
- Anti-histamínicos que não dependem do peso (cetirizina, desloratadina) com dose por idade.
- Modo escuro automático.

## Instalar no iPhone
Abrir o link no Safari → Partilhar → **Adicionar ao ecrã principal**.

## Dados
Os fármacos e doses estão em [`js/data.js`](js/data.js).

> As doses são indicativas e não substituem o julgamento clínico. A responsabilidade da prescrição é de quem prescreve.

## Atualizar
Depois de alterar ficheiros, incrementar `VERSAO` em `sw.js` para os dispositivos receberem a nova versão.
