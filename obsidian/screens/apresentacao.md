---
name: screen-apresentacao
description: Tour em 3D do NexoSaúde, simulações e arquivo portátil.
title: Apresentação interativa
tags: [nexosaude, brain, screens, plataforma]
---

# Apresentação interativa

Abra `web/apresentacao/index.html` no navegador ou clique em **Explorar a clínica em 3D** na [[landing-page]]. A página e o arquivo portátil funcionam sem login, sem Firebase e sem conexão externa. Todos os exemplos são fictícios. O estado fica em memória e desaparece ao recarregar.

## Roteiro para uma demonstração

Na landing, a apresentação aparece na seção `#tour`. A roda do mouse e o gesto vertical rolam a página. Arraste na horizontal para girar e use + ou − para ampliar ou reduzir. A tela cheia mantém a etapa e os dados da simulação.

1. Em **Agenda**, escolha um horário para Lívia.
2. No **Portal do paciente**, confirme ou solicite outro horário. Mostre a decisão da recepção e volte à agenda para mostrar o resultado.
3. Em **Odontologia**, selecione o dente do procedimento de exemplo e finalize. A evolução vai para o prontuário e a baixa financeira permanece separada.
4. Em **Psicologia**, altere a quarta sessão de Caio. O exemplo usa um pacote de R$ 600 com quatro sessões previstas e três presenças. Atestado ou sessão pendente deixam o valor em R$ 450. Presença ou falta sem atestado levam a R$ 600. Veja [[psychology-packages]] e `lib/services/package_billing.dart`.
5. No **Financeiro**, alterne as unidades e simule um recebimento. O valor pago fica fixo até refazer o exemplo.
6. Em **Multiclínicas**, compare as ferramentas e recebimentos de cada unidade. **Concluir tour** abre o resumo das escolhas.

Arraste para girar, use a roda do mouse ou a pinça para ampliar e clique nas salas ou etiquetas. As setas do teclado navegam, A e D giram, R restaura a câmera e Esc volta à visão geral. Em **Módulos → Reiniciar simulação**, os exemplos voltam ao início. Sem WebGL 2, imagens da própria maquete preservam a navegação e os exercícios.

## Arquivos e manutenção

- `web/apresentacao/clinica.js` cria as salas. `visao.js` controla a câmera e a seleção. `tour.js` contém os exemplos e a navegação. `tour.css` define a apresentação responsiva.
- A pasta do tour fica na raiz do Hosting quando o projeto passa pelo processo habitual de build e organização. O logo é o mesmo da página inicial. Nenhum comando abaixo publica o site.
- Para exportar um único HTML com as bibliotecas, fontes, licenças e vistas estáticas, rode `node tool/apresentacao/exportar.cjs`. O arquivo `dist/NexoSaude.html` pode ser copiado sozinho para outro aparelho e é preservado por `flutter clean`.
- Apenas para desenvolvimento, instale as ferramentas com `npm ci --prefix tool/apresentacao --ignore-scripts`. O teste usa Chrome local e aceita o executável indicado por `CHROME_PATH`.
- Após mudar a cena ou as versões das bibliotecas, rode `npm run assets --prefix tool/apresentacao`. A geração recompila o conjunto local do Three.js e renderiza as sete vistas WebP. Para atualizar apenas as vistas, use `node tool/apresentacao/preparar.cjs --imagens`.
- Para verificar o HTML portátil, a página local, o fluxo de atendimento e os tamanhos de tela, rode `node --test tool/apresentacao/tour.test.cjs test/web_security.test.js`.
