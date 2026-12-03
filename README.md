# 🚲 Pedal SA

**Pedale de verdade, ande em San Andreas.** Um sensor de cadência na sua bike mede o ritmo das
suas pernas, e o CJ pedala no mesmo ritmo no GTA San Andreas (PC). Pedalou mais forte, ele
acelera. Parou, ele vai no embalo. A subida da Mount Chiliad pesa.

[![ci](https://github.com/1paulobarbosa/pedal-sa/actions/workflows/ci.yml/badge.svg)](https://github.com/1paulobarbosa/pedal-sa/actions/workflows/ci.yml)
![Node 24](https://img.shields.io/badge/node-24-5fa04e)
![GTA SA 1.0 US](https://img.shields.io/badge/GTA%20SA-1.0%20US-f2994a)
![Windows](https://img.shields.io/badge/jogo-Windows-0078d4)
[![licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)](LICENSE)

![O painel da ponte: cadência, velocidade, pedalada e conexão do sensor](docs/assets/painel.png)

## Como funciona

```mermaid
flowchart LR
    S["Sensor de cadência<br/>(Bluetooth ou ANT+)"] --> B["Ponte no PC<br/>painel em localhost:47821"]
    B -- "UDP, 20x por segundo" --> P["PedalSA.asi<br/>dentro do gta_sa.exe"]
    P --> CJ(("CJ pedala<br/>no seu ritmo"))
    B -. "modo teclado" .-> W["tecla W"]
    W -.-> CJ
```

1. **O sensor** manda a cadência. Pode ser um sensor de pedivela Bluetooth (CooSpo, Magene, Garmin…),
   uma bike com Bluetooth (FTMS) ou um sensor ANT+ com pendrive USB.
2. **A ponte** roda no PC: conecta no sensor pelo próprio Chrome, transforma rpm em velocidade com
   uma marcha virtual (90 rpm ≈ 31 km/h) e conta a distância e o tempo da pedalada.
3. **O plugin** roda dentro do jogo: quando o CJ está numa bicicleta, segura o pedal para as pernas
   mexerem e ajusta a velocidade da bike para a da sua cadência. Você esterça e freia no teclado.

## O que tem de bom

- **Sem driver de Bluetooth.** O sensor conecta pelo Web Bluetooth do Chrome ou do Edge. Nada de
  módulo nativo para instalar.
- **A física continua sendo do jogo.** O plugin só mexe na velocidade para frente: curva, queda,
  batida e gravidade continuam iguais.
- **Ladeira pesa.** Numa subida de 10% você anda 15% mais devagar com a mesma cadência. Na descida,
  a gravidade pode passar da velocidade das pernas.
- **Freio é seu.** Enquanto você segura o freio, o plugin não interfere.
- **HUD no jogo.** Cadência e velocidade no alto da tela. F7 liga e desliga.
- **Modo teclado.** Sem plugin (ou na Definitive Edition), a ponte aperta o W no ritmo da pedalada.
- **Sem sensor também dá.** Um simulador e um controle no painel para testar tudo sem hardware.

## Do que você precisa

| Item       | Detalhe                                                                                                                                      |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| PC         | Windows 10 ou 11, com Bluetooth (ou um pendrive ANT+)                                                                                        |
| Jogo       | GTA San Andreas **clássico, versão 1.0 US**. A versão da Steam ou da Rockstar Launcher precisa passar por um downgrader para a 1.0 US antes. |
| ASI Loader | [Ultimate ASI Loader](https://github.com/ThirteenAG/Ultimate-ASI-Loader), instalado conforme o README dele para o GTA SA                     |
| Node.js    | [versão 24](https://nodejs.org), no PC onde o jogo roda                                                                                      |
| Sensor     | Cadência Bluetooth (CSC), bike com Bluetooth (FTMS) ou ANT+ com pendrive                                                                     |

## Instalação

**1. Pegue o plugin.** Baixe `PedalSA.asi` e `PedalSA.ini` do artefato **PedalSA** da última
execução do [CI](https://github.com/1paulobarbosa/pedal-sa/actions/workflows/ci.yml), ou compile
você mesmo (veja [Compilar o plugin](#compilar-o-plugin)).

**2. Instale no jogo.** Copie os dois arquivos para a pasta do GTA (onde fica o `gta_sa.exe`) ou
para a pasta `scripts`, conforme o seu ASI Loader.

**3. Prepare a ponte.** No PC, com o Node 24 instalado:

```powershell
git clone https://github.com/1paulobarbosa/pedal-sa.git
cd pedal-sa
corepack enable
pnpm install
```

**4. Ligue a ponte e o sensor.**

```powershell
pnpm start
```

Abra http://localhost:47821 no Chrome ou no Edge, gire o pedivela para acordar o sensor e clique
em **Conectar sensor**. Deixe essa aba aberta.

**5. Pedale.** Abra o GTA, suba numa BMX, Bike ou Mountain Bike e pedale.

## No jogo

| Tecla     | O que faz                                                   |
| --------- | ----------------------------------------------------------- |
| **F7**    | Liga e desliga o plugin ("PEDAL SA LIGADO / DESLIGADO")     |
| **A / D** | Esterça, como sempre                                        |
| **S**     | Freia; enquanto você freia, o plugin não mexe na velocidade |

O que o HUD pode dizer:

| Mensagem                       | Quer dizer                                                                                    |
| ------------------------------ | --------------------------------------------------------------------------------------------- |
| `88 RPM   31 KM/H`             | Tudo certo                                                                                    |
| `PEDAL SA: ABRA A PONTE NO PC` | O plugin não está recebendo nada. A ponte está rodando?                                       |
| `PEDAL SA: SENSOR SEM SINAL`   | A ponte está ligada, mas o sensor parou. Pedale ou reconecte no painel.                       |
| `PEDAL SA: PORTA UDP OCUPADA`  | Outro programa usa a porta 47820. Troque `Port` no `PedalSA.ini` e use `--udp-port` na ponte. |

## Configuração

### Ponte

Na linha de comando (`pnpm start --source ant`) ou num arquivo `.env` na raiz (modelo em
[`.env.example`](.env.example)).

| Flag           | Padrão     | O que é                                                                 |
| -------------- | ---------- | ----------------------------------------------------------------------- |
| `--source`     | `browser`  | De onde vem a cadência: `browser` (Bluetooth no painel), `ant` ou `sim` |
| `--output`     | `plugin`   | Como move o CJ: `plugin` (UDP para o .asi), `keys` (teclado) ou `both`  |
| `--gear`       | `2.75`     | Marcha virtual, coroa ÷ catraca (44/16). Mais alta = mais rápido        |
| `--wheel`      | `2.105`    | Circunferência da roda, em metros (700x25c)                             |
| `--port`       | `47821`    | Porta do painel (só localhost)                                          |
| `--udp-port`   | `47820`    | Porta do plugin; tem que bater com `Port` no `PedalSA.ini`              |
| `--ant-device` | o primeiro | Número do sensor ANT+ a seguir                                          |

### Plugin

No [`PedalSA.ini`](apps/plugin/PedalSA.ini), ao lado do `.asi`:

| Chave                     | Padrão | O que é                                               |
| ------------------------- | ------ | ----------------------------------------------------- |
| `ToggleKey`               | `0x76` | Tecla de liga/desliga (F7)                            |
| `AccelMps2` / `DecelMps2` | `1.5`  | Quanto a bike ganha e perde de velocidade por segundo |
| `MaxKmh`                  | `65`   | Teto de velocidade                                    |
| `HillFactor`              | `1.5`  | Peso das subidas (0 desliga)                          |
| `MinRpm`                  | `10`   | Abaixo disso o CJ vai no embalo                       |
| `ShowHud`                 | `1`    | Mostra cadência e velocidade na tela                  |

### Modo teclado

Para a Definitive Edition, ou se você não quiser instalar o `.asi`:

```powershell
pnpm start --output keys
```

A ponte segura o W em cadência média e dá toques cada vez mais rápidos acima de 80 rpm. Ela
começa **desarmada**: suba na bike, deixe o jogo em foco e aperte **F8** (ou o botão no painel).
É menos preciso que o plugin, porque quem decide a velocidade é o jogo.

### ANT+

```powershell
pnpm start --source ant
```

No Windows o pendrive precisa do driver WinUSB, instalado com o [Zadig](https://zadig.akeo.ie).

### Sem sensor

```powershell
pnpm start --source sim
```

Roda uma pedalada roteirizada (aquecimento, ritmo de cruzeiro e um sprint a cada dois minutos).
No modo normal, o painel também tem um controle para simular a cadência na mão.

## Desenvolvimento

```bash
pnpm install
pnpm typecheck && pnpm lint && pnpm test   # tudo o que o CI roda
pnpm dev                                   # ponte com o simulador, recarrega ao salvar
```

```
apps/
  bridge/   ponte em Node 24 (TypeScript rodando direto, sem build)
    src/domain/    regras puras: marcha virtual, filtro de cadência, pedalada, pacote UDP
    src/sources/   ANT+ e simulador (o Bluetooth fica no painel)
    src/outputs/   UDP para o plugin e teclado (agente PowerShell com SendInput)
    src/http/      painel e API, só em localhost
    public/        o painel
  plugin/   PedalSA.asi em C++ sobre o plugin-sdk
    src/           controle da bike, receptor UDP, HUD, .ini
    test/          testes da lógica, sem precisar do jogo
docs/       arquitetura e decisões
```

A arquitetura, o formato do pacote UDP e as decisões estão em [`docs/`](docs/architecture.md).

### Compilar o plugin

Em qualquer máquina com Docker (Mac, Linux, CI), com clang e MinGW:

```bash
pnpm build:plugin   # dist/PedalSA.asi e dist/PedalSA.ini
```

No Windows, com o Visual Studio 2022 e um checkout do [plugin-sdk](https://github.com/DK22Pac/plugin-sdk):

```powershell
cmake -S apps/plugin -B build/plugin -A Win32 -DPLUGIN_SDK_DIR=C:/dev/plugin-sdk
cmake --build build/plugin --config Release
```

## Estado

- ✅ Ponte testada de ponta a ponta com o simulador.
- ✅ Plugin compila para Windows 32-bit e só depende de DLLs do sistema.
- ✅ Lógica do plugin coberta por testes. O formato do pacote é conferido dos dois lados com os
  mesmos bytes.
- ⏳ **Falta o primeiro teste dentro do jogo.** Ele vai dizer se a sensação precisa de ajuste
  (`AccelMps2`, `DecelMps2`, `HillFactor`) e confirmar a animação das pernas.

Próximas ideias: rotas com checkpoints pelo mapa (Grove Street → topo da Mount Chiliad, com tempo e
distância) e, em bikes inteligentes (FTMS), a ladeira do jogo virando carga de verdade na perna.

## Créditos

- [plugin-sdk](https://github.com/DK22Pac/plugin-sdk), de DK22Pac e da comunidade, que torna o
  plugin possível.
- [Ultimate ASI Loader](https://github.com/ThirteenAG/Ultimate-ASI-Loader), de ThirteenAG.
- A leitura dos sensores Bluetooth veio do [Pedalasso](https://www.pedalasso.com.br).

## Aviso

Projeto pessoal e sem fins comerciais, feito para quem tem o jogo. Este repositório não contém
nenhum arquivo do GTA San Andreas. GTA e Grand Theft Auto são marcas da Take-Two Interactive; este
projeto não tem relação com a Rockstar Games nem com a Take-Two.

## Licença

[MIT](LICENSE), para o código deste repositório.
